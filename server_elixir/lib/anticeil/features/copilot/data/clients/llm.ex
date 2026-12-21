defmodule Anticeil.Features.Copilot.Ai.Llm do
  alias Anticeil.Features.Copilot.Ai.Voice
  alias Anticeil.Config.Env
  alias Anticeil.Features.Copilot.{Entitlement, Utils}

  def call_omniroute_chat(params) do
    api_key = Env.omniroute_api_key()

    if api_key == "" do
      {:error, "AI_NOT_CONFIGURED"}
    else
      model = Env.omniroute_text_model()
      messages = normalize_messages(params[:messages] || [])

      body =
        %{
          model: model,
          temperature: params[:temperature] || 0.3,
          max_tokens: params[:maxTokens] || 700,
          messages: messages
        }
        |> then(fn map ->
          if params[:json], do: Map.put(map, :response_format, %{type: "json_object"}), else: map
        end)

      case Req.post("#{Env.omniroute_base_url()}/chat/completions",
             json: body,
             headers: [{"authorization", "Bearer #{api_key}"}],
             receive_timeout: params[:timeoutMs] || 8000,
             retry: false
           ) do
        {:ok, %{status: status, body: data}} when status < 400 ->
          content =
            if is_map(data),
              do: get_in(data, ["choices", Access.at(0), "message", "content"]),
              else: nil

          content = to_string(content || "") |> String.trim()

          if content == "",
            do: {:error, "EMPTY_RESPONSE"},
            else: {:ok, %{content: content, model: model}}

        {:ok, %{status: status}} ->
          {:error, "HTTP_#{status}"}

        _ ->
          {:error, "UPSTREAM_UNREACHABLE"}
      end
    end
  end

  def process_interviewer_turn(params) do
    started_at = System.monotonic_time(:millisecond)
    clean_question = params[:questionText] |> to_string() |> String.trim()

    if clean_question == "" do
      %{
        originalQuestion: "",
        translatedQuestionId: "",
        bullets: [],
        latencyMs: 0,
        model: "none"
      }
    else
      answer_label = if params[:answerLanguage] == "en", do: "English", else: "Indonesian"
      cv_summary = params[:cvContextSummary]

      cv_block =
        if cv_summary not in [nil, ""] do
          "Candidate CV facts: #{String.slice(to_string(cv_summary), 0, 850)}"
        else
          "No CV uploaded yet; give strong practical engineering/product STAR points."
        end

      system_prompt =
        if params[:includeCvBullets] do
          """
          You are Interview Copilot, a real-time interview copilot. Return strict JSON with keys:
          - "translatedId": natural Indonesian translation of the interviewer question (1 sentence).
          - "bullets": array of 2 to 3 crisp, high-impact spoken talking points in #{answer_label}, tailored strictly to the candidate CV facts (each <= 18 words, concrete metrics/projects first).
          """
        else
          ~s(Translate the speaker utterance naturally into crisp Indonesian. Return strict JSON: {"translatedId": "...", "bullets": []}.)
        end

      user_content =
        "Role: #{params[:targetRole] || "Software / Product"}\n#{if params[:includeCvBullets], do: cv_block <> "\n", else: ""}Interviewer said: \"#{clean_question}\""

      result =
        call_omniroute_chat(
          messages: [
            %{role: "system", content: system_prompt},
            %{role: "user", content: user_content}
          ],
          temperature: 0.3,
          maxTokens: 700,
          json: true,
          timeoutMs: 5000
        )

      case result do
        {:ok, %{content: content, model: model}} ->
          case Jason.decode(content) do
            {:ok, parsed} ->
              Entitlement.record_copilot_api_spend_usd(params[:userId], 0.00018)

              bullets =
                if params[:includeCvBullets] and is_list(parsed["bullets"]) do
                  parsed["bullets"]
                  |> Enum.map(&to_string/1)
                  |> Enum.map(&String.trim/1)
                  |> Enum.reject(&(&1 == ""))
                  |> Enum.take(3)
                else
                  []
                end

              %{
                originalQuestion: clean_question,
                translatedQuestionId:
                  to_string(parsed["translatedId"] || clean_question) |> String.trim(),
                bullets: bullets,
                latencyMs: System.monotonic_time(:millisecond) - started_at,
                model: model
              }

            _ ->
              failed_turn(clean_question, started_at, "INVALID_JSON")
          end

        {:error, reason} ->
          failed_turn(clean_question, started_at, reason)
      end
    end
  end

  defp failed_turn(clean_question, started_at, reason) do
    %{
      originalQuestion: clean_question,
      translatedQuestionId: clean_question,
      bullets: [],
      latencyMs: System.monotonic_time(:millisecond) - started_at,
      model: "unavailable",
      error: reason
    }
  end

  def translate_applicant_speech(params) do
    clean = params[:sourceText] |> to_string() |> String.trim()

    cond do
      clean == "" ->
        ""

      Utils.sanitize_groq_lang(params[:sourceLang]) ==
          Utils.sanitize_groq_lang(params[:targetLang]) ->
        clean

      true ->
        result =
          call_omniroute_chat(
            messages: [
              %{
                role: "system",
                content:
                  "Translate live spoken meeting/interview speech from #{params[:sourceLang]} to natural conversational #{params[:targetLang]}. Output ONLY the spoken translation text, no quotes or notes."
              },
              %{role: "user", content: clean}
            ],
            temperature: 0.25,
            maxTokens: 400
          )

        case result do
          {:ok, %{content: content}} ->
            Entitlement.record_copilot_api_spend_usd(params[:userId], 0.00012)
            cleaned = String.replace(content, ~r/^["']|["']$/, "")
            if cleaned == "", do: clean, else: cleaned

          _ ->
            clean
        end
    end
  end

  def process_applicant_turn(params) do
    started_at = System.monotonic_time(:millisecond)

    translated_text =
      translate_applicant_speech(%{
        sourceText: params[:sourceText],
        sourceLang: params[:sourceLang],
        targetLang: params[:targetLang]
      })

    if params[:synthesizeAudio] != true or translated_text == "" do
      %{
        sourceText: params[:sourceText],
        translatedText: translated_text,
        ttsProvider: "browser_fallback",
        fallbackToBrowser: true,
        latencyMs: System.monotonic_time(:millisecond) - started_at
      }
    else
      tts =
        Voice.synthesize_kokoro_speech(%{
          text: translated_text,
          embeddingRef: params[:embeddingRef]
        })

      %{
        sourceText: params[:sourceText],
        translatedText: translated_text,
        audioBase64: tts[:audioBase64],
        audioMimeType: tts[:audioMimeType],
        ttsProvider: tts.ttsProvider,
        fallbackToBrowser: tts.fallbackToBrowser,
        latencyMs: System.monotonic_time(:millisecond) - started_at
      }
    end
  end

  def generate_warmup_turn(params) do
    started_at = System.monotonic_time(:millisecond)
    lang_label = if params[:language] == "id", do: "Indonesian", else: "English"

    system_prompt = """
    You are an encouraging senior interviewer running a quick pre-call warm-up in #{lang_label}. Keep audio zero-cost (short text turns only). Return strict JSON with keys:
    - "feedback": 1 short actionable sentence reviewing the user's previous response (or warm greeting on turn 0).
    - "nextQuestion": 1 realistic role/CV-specific interview question in #{lang_label}.
    - "translatedQuestionId": crisp Indonesian translation of nextQuestion.
    """

    user_content =
      "Role: #{params[:targetRole] || "Senior Engineer"}\nTurn: #{params[:turnIndex] || 0}\nCV summary: #{params[:cvContextSummary] || "General technical/product background"}\nCandidate last reply: #{params[:candidateResponse] || "(Starting warm-up session)"}"

    result =
      call_omniroute_chat(
        messages: [
          %{role: "system", content: system_prompt},
          %{role: "user", content: user_content}
        ],
        temperature: 0.45,
        maxTokens: 700,
        json: true
      )

    with {:ok, %{content: content}} <- result,
         {:ok, parsed} <- Jason.decode(content) do
      Entitlement.record_copilot_api_spend_usd(params[:userId], 0.0001)

      %{
        feedback: to_string(parsed["feedback"] || "") |> String.trim(),
        nextQuestion: to_string(parsed["nextQuestion"] || "") |> String.trim(),
        translatedQuestionId: to_string(parsed["translatedQuestionId"] || "") |> String.trim(),
        latencyMs: System.monotonic_time(:millisecond) - started_at
      }
    else
      {:error, reason} ->
        %{
          feedback: "",
          nextQuestion: "",
          translatedQuestionId: "",
          latencyMs: System.monotonic_time(:millisecond) - started_at,
          error: reason
        }

      _ ->
        %{
          feedback: "",
          nextQuestion: "",
          translatedQuestionId: "",
          latencyMs: System.monotonic_time(:millisecond) - started_at,
          error: "INVALID_JSON"
        }
    end
  end

  defp normalize_messages(messages) when is_list(messages) do
    Enum.map(messages, fn message ->
      %{
        "role" => to_string(message[:role] || message["role"] || "user"),
        "content" => to_string(message[:content] || message["content"] || "")
      }
    end)
  end

  defp normalize_messages(_), do: []
end
