defmodule AnticeilChatApi.Features.Copilot.Ai do
  alias AnticeilChatApi.Config.Env
  alias AnticeilChatApi.Core.Multipart
  alias AnticeilChatApi.Features.Copilot.{Entitlement, Types, Utils}

  @omniroute_stt_model "groq/whisper-large-v3-turbo"

  def omniroute_stt_model, do: @omniroute_stt_model

  def resolve_voice_playback_params(embedding_ref) do
    raw =
      case embedding_ref |> to_string() |> String.trim() do
        "" -> "af_heart"
        value -> value
      end

    if not String.starts_with?(raw, "clone:") do
      %{voiceRef: raw, speed: 1.0}
    else
      parts = String.split(raw, ":")
      base_voice = Enum.at(parts, 1)
      style = Enum.at(parts, 2)

      voice_ref =
        if base_voice && Map.has_key?(Types.kokoro_to_openai_voice_map(), base_voice),
          do: base_voice,
          else: "bm_daniel"

      speed = if style == "warm", do: 0.94, else: if(style == "crisp", do: 1.06, else: 1.0)
      %{voiceRef: voice_ref, speed: speed}
    end
  end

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

  def transcribe_copilot_audio(params) do
    started_at = System.monotonic_time(:millisecond)

    base64_clean =
      params[:audioBase64]
      |> to_string()
      |> String.replace(~r/^data:[^;]+;base64,/, "")
      |> String.trim()

    if base64_clean == "" do
      %{text: "", provider: "unavailable", error: "EMPTY_AUDIO", latencyMs: 0}
    else
      case Base.decode64(base64_clean) do
        {:ok, audio} when byte_size(audio) < 300 ->
          %{
            text: "",
            provider: "unavailable",
            error: "AUDIO_TOO_SHORT",
            latencyMs: System.monotonic_time(:millisecond) - started_at
          }

        {:ok, audio} ->
          transcribe_audio(params, audio, started_at)

        :error ->
          %{
            text: "",
            provider: "unavailable",
            error: "EMPTY_AUDIO",
            latencyMs: System.monotonic_time(:millisecond) - started_at
          }
      end
    end
  end

  defp transcribe_audio(params, audio, started_at) do
    mime = params[:mimeType] || "audio/webm"

    ext =
      cond do
        String.contains?(mime, "mp4") -> "m4a"
        String.contains?(mime, "wav") -> "wav"
        true -> "webm"
      end

    file_name = params[:fileName] || "segment.#{ext}"
    lang = Utils.sanitize_groq_lang(params[:language])
    api_key = Env.omniroute_api_key()

    if api_key == "" do
      %{
        text: "",
        provider: "unavailable",
        error: "AI_NOT_CONFIGURED",
        latencyMs: System.monotonic_time(:millisecond) - started_at
      }
    else
      fields =
        [
          {:file, "file", file_name, mime, audio},
          {"model", @omniroute_stt_model},
          {"temperature", "0"}
        ]
        |> then(fn fields -> if lang, do: fields ++ [{"language", lang}], else: fields end)

      {body, content_type} = Multipart.build(fields)

      case Req.post("#{Env.omniroute_base_url()}/audio/transcriptions",
             body: body,
             headers: [{"authorization", "Bearer #{api_key}"}, {"content-type", content_type}],
             receive_timeout: 60_000,
             retry: false
           ) do
        {:ok, %{status: status, body: data}} when status < 400 ->
          Entitlement.record_copilot_api_spend_usd(0.00025)

          %{
            text: to_string((is_map(data) && data["text"]) || "") |> String.trim(),
            provider: "omniroute_whisper",
            latencyMs: System.monotonic_time(:millisecond) - started_at
          }

        {:ok, %{status: status}} ->
          %{
            text: "",
            provider: "unavailable",
            error: "HTTP_#{status}",
            latencyMs: System.monotonic_time(:millisecond) - started_at
          }

        _ ->
          %{
            text: "",
            provider: "unavailable",
            error: "UPSTREAM_UNREACHABLE",
            latencyMs: System.monotonic_time(:millisecond) - started_at
          }
      end
    end
  end

  def synthesize_kokoro_speech(params) do
    clean_text = params[:text] |> to_string() |> String.trim()

    if clean_text == "" do
      %{ttsProvider: "browser_fallback", fallbackToBrowser: true}
    else
      %{voiceRef: voice_ref, speed: speed} = resolve_voice_playback_params(params[:embeddingRef])
      kokoro_url = Env.kokoro_tts_url()

      kokoro_result =
        if kokoro_url != "" do
          endpoint =
            if String.ends_with?(kokoro_url, "/audio/speech"),
              do: kokoro_url,
              else: "#{kokoro_url}/v1/audio/speech"

          do_tts_request(endpoint, %{
            model: "kokoro",
            input: clean_text,
            voice: voice_ref,
            response_format: "mp3",
            speed: speed
          })
        end

      case kokoro_result do
        %{audio: audio, mime: mime} when byte_size(audio) > 100 ->
          %{
            audioBase64: Base.encode64(audio),
            audioMimeType: mime || "audio/mpeg",
            ttsProvider: "kokoro_82m",
            fallbackToBrowser: false
          }

        _ ->
          hf_token = Env.huggingface_token()

          hf_result =
            if hf_token != "" do
              case Req.post(
                     "https://router.huggingface.co/hf-inference/models/hexgrad/Kokoro-82M",
                     json: %{inputs: clean_text, parameters: %{voice: voice_ref}},
                     headers: [{"authorization", "Bearer #{hf_token}"}],
                     decode_body: false,
                     receive_timeout: 60_000,
                     retry: false
                   ) do
                {:ok, %{status: status, body: body, headers: headers}}
                when status < 400 and byte_size(body) > 100 ->
                  Entitlement.record_copilot_api_spend_usd(0.0001)
                  %{audio: body, mime: header_value(headers, "content-type") || "audio/flac"}

                _ ->
                  nil
              end
            end

          case hf_result do
            %{audio: audio, mime: mime} ->
              %{
                audioBase64: Base.encode64(audio),
                audioMimeType: mime,
                ttsProvider: "kokoro_82m",
                fallbackToBrowser: false
              }

            _ ->
              synthesize_openai_fallback(clean_text, voice_ref)
          end
      end
    end
  end

  defp synthesize_openai_fallback(clean_text, voice_ref) do
    openai_key = Env.openai_api_key()

    if openai_key == "" do
      %{ttsProvider: "browser_fallback", fallbackToBrowser: true}
    else
      voice = Map.get(Types.kokoro_to_openai_voice_map(), voice_ref, "nova")

      case Req.post("https://api.openai.com/v1/audio/speech",
             json: %{model: "tts-1", input: clean_text, voice: voice, response_format: "mp3"},
             headers: [{"authorization", "Bearer #{openai_key}"}],
             decode_body: false,
             receive_timeout: 60_000,
             retry: false
           ) do
        {:ok, %{status: status, body: body}} when status < 400 ->
          Entitlement.record_copilot_api_spend_usd(0.0012)

          %{
            audioBase64: Base.encode64(body),
            audioMimeType: "audio/mpeg",
            ttsProvider: "openai_tts",
            fallbackToBrowser: false
          }

        _ ->
          %{ttsProvider: "browser_fallback", fallbackToBrowser: true}
      end
    end
  end

  defp do_tts_request(endpoint, body) do
    headers =
      if Env.huggingface_token() != "",
        do: [{"authorization", "Bearer #{Env.huggingface_token()}"}],
        else: []

    case Req.post(endpoint,
           json: body,
           headers: headers,
           decode_body: false,
           receive_timeout: 60_000,
           retry: false
         ) do
      {:ok, %{status: status, body: response_body, headers: response_headers}}
      when status < 400 ->
        %{audio: response_body, mime: header_value(response_headers, "content-type")}

      _ ->
        nil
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
          You are Atlas Copilot, a real-time interview copilot. Return strict JSON with keys:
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
              Entitlement.record_copilot_api_spend_usd(0.00018)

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
            Entitlement.record_copilot_api_spend_usd(0.00012)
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
        synthesize_kokoro_speech(%{text: translated_text, embeddingRef: params[:embeddingRef]})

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
      Entitlement.record_copilot_api_spend_usd(0.0001)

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

  defp header_value(headers, key) do
    headers
    |> Enum.find(fn {name, _} -> String.downcase(to_string(name)) == key end)
    |> then(fn
      nil -> nil
      {_, value} -> value |> to_string() |> String.split(",") |> List.first() |> String.trim()
    end)
  end
end
