defmodule Anticeil.Features.Copilot.Websocket do
  @behaviour WebSock

  alias Anticeil.Features.Copilot.{Ai, CvParser, Entitlement, Types, Wallet}

  @default_ctx %{
    sessionId: nil,
    mode: "interview",
    targetApp: "colony_voice",
    sourceLang: "id",
    targetLang: "en",
    answerLanguage: "id",
    voiceId: "kokoro_af_heart",
    targetRole: "Software Engineer",
    deviceHash: nil
  }

  @impl true
  def init(%{user_id: user_id}) do
    wallet = Wallet.get_or_sync_user_copilot_wallet(user_id)

    connected = %{
      "type" => "connected",
      "userId" => user_id,
      "planTier" => wallet.planTier,
      "dewMinutesRemaining" => Float.round(wallet.dewBalanceSeconds / 60, 2)
    }

    {:push, {:text, Jason.encode!(connected)},
     %{user_id: user_id, ctx: Map.put(@default_ctx, :userId, user_id)}}
  end

  @impl true
  def handle_in({data, opcode: :text}, state) do
    case Jason.decode(data) do
      {:ok, msg} when is_map(msg) ->
        {messages, state} = handle_message(msg, state)
        respond(messages, state)

      _ ->
        {:ok, state}
    end
  end

  def handle_in({_data, _opcode}, state), do: {:ok, state}

  @impl true
  def handle_info(_message, state), do: {:ok, state}

  @impl true
  def terminate(_reason, _state), do: :ok

  defp respond([], state), do: {:ok, state}

  defp respond(messages, state) do
    {:push, Enum.map(messages, &{:text, Jason.encode!(&1)}), state}
  end

  defp handle_message(%{"type" => "session_init"} = msg, state) do
    ctx = state.ctx

    ctx =
      ctx
      |> Map.put(
        :sessionId,
        if(msg["sessionId"], do: to_string(msg["sessionId"]), else: ctx.sessionId)
      )
      |> Map.put(:mode, Types.sanitize_mode(msg["mode"] || ctx.mode))
      |> Map.put(:targetApp, Types.sanitize_target_app(msg["targetApp"] || ctx.targetApp))
      |> Map.put(:sourceLang, to_string(msg["sourceLang"] || ctx.sourceLang))
      |> Map.put(:targetLang, to_string(msg["targetLang"] || ctx.targetLang))
      |> Map.put(:answerLanguage, if(msg["answerLanguage"] == "en", do: "en", else: "id"))
      |> Map.put(:voiceId, to_string(msg["voiceId"] || ctx.voiceId))
      |> Map.put(:targetRole, to_string(msg["targetRole"] || ctx.targetRole))
      |> Map.put(
        :deviceHash,
        if(msg["deviceHash"], do: to_string(msg["deviceHash"]), else: ctx.deviceHash)
      )

    entitlement = Entitlement.build_copilot_entitlement_state(ctx.userId, ctx.deviceHash)

    {[%{"type" => "session_ready", "mode" => ctx.mode, "state" => entitlement}],
     %{state | ctx: ctx}}
  end

  defp handle_message(%{"type" => "heartbeat"} = msg, state) do
    ctx = state.ctx

    if ctx.sessionId == nil do
      {[], state}
    else
      meter =
        Entitlement.meter_copilot_heartbeat(%{
          userId: ctx.userId,
          sessionId: ctx.sessionId,
          deltaSeconds: to_number(msg["deltaSeconds"], 5),
          mode: if(msg["mode"], do: Types.sanitize_mode(msg["mode"]), else: ctx.mode),
          deviceHash: ctx.deviceHash
        })

      messages = [
        %{
          "type" => "quota_update",
          "dewMinutesRemaining" => meter.dewMinutesRemaining,
          "warmupSecondsRemaining" => meter.warmupSecondsRemaining,
          "freeTrialRemainingSeconds" => meter.freeTrialRemainingSeconds,
          "exhausted" => meter.exhausted,
          "code" => meter[:code] || nil
        }
      ]

      messages =
        if meter.exhausted do
          messages ++ [%{"type" => "quota_exhausted", "code" => meter[:code] || "EXHAUSTED"}]
        else
          messages
        end

      {messages, state}
    end
  end

  defp handle_message(%{"type" => "interviewer_audio"} = msg, state) do
    ctx = state.ctx
    req_mode = if msg["mode"], do: Types.sanitize_mode(msg["mode"]), else: ctx.mode
    question_text = msg["textOverride"] |> to_string() |> String.trim()

    {question_text, stt_latency} =
      if question_text == "" and msg["audioBase64"] not in [nil, ""] do
        stt =
          Ai.transcribe_copilot_audio(%{
            userId: ctx.userId,
            audioBase64: to_string(msg["audioBase64"]),
            mimeType: if(msg["mimeType"], do: to_string(msg["mimeType"]), else: "audio/webm"),
            language: if(msg["interviewerLang"], do: to_string(msg["interviewerLang"]), else: nil)
          })

        {stt.text, stt[:latencyMs] || 0}
      else
        {question_text, 0}
      end

    if question_text == "" do
      {[], state}
    else
      cv = CvParser.get_cached_user_cv(ctx.userId)

      turn =
        Ai.process_interviewer_turn(%{
          userId: ctx.userId,
          questionText: question_text,
          cvContextSummary: cv && cv["summaryText"],
          includeCvBullets: req_mode in ["interview", "full_assist"],
          answerLanguage: if(msg["answerLanguage"] == "en", do: "en", else: ctx.answerLanguage),
          targetRole:
            to_string(msg["targetRole"] || ctx.targetRole || (cv && cv["headline"]) || "")
        })

      turn_id = msg["turnId"] || "turn_#{System.system_time(:millisecond)}"

      messages = [
        %{
          "type" => "interviewer_transcript",
          "turnId" => turn_id,
          "original" => turn.originalQuestion,
          "translatedId" => turn.translatedQuestionId,
          "latencyMs" => stt_latency + turn.latencyMs
        }
      ]

      messages =
        if req_mode in ["interview", "full_assist"] do
          messages ++
            [
              %{
                "type" => "cv_suggestion_bullets",
                "turnId" => turn_id,
                "bullets" => turn.bullets,
                "model" => turn.model,
                "latencyMs" => turn.latencyMs
              }
            ]
        else
          messages
        end

      {messages, state}
    end
  end

  defp handle_message(%{"type" => "applicant_audio"} = msg, state) do
    ctx = state.ctx
    req_mode = if msg["mode"], do: Types.sanitize_mode(msg["mode"]), else: ctx.mode
    spoken_text = msg["textOverride"] |> to_string() |> String.trim()

    {spoken_text, stt_latency} =
      if spoken_text == "" and msg["audioBase64"] not in [nil, ""] do
        stt =
          Ai.transcribe_copilot_audio(%{
            userId: ctx.userId,
            audioBase64: to_string(msg["audioBase64"]),
            mimeType: if(msg["mimeType"], do: to_string(msg["mimeType"]), else: "audio/webm"),
            language: to_string(msg["sourceLang"] || ctx.sourceLang || "id")
          })

        {stt.text, stt[:latencyMs] || 0}
      else
        {spoken_text, 0}
      end

    if spoken_text == "" do
      {[], state}
    else
      entitlement = Entitlement.build_copilot_entitlement_state(ctx.userId, ctx.deviceHash)
      selected_voice = Enum.find(entitlement.voices, &(&1.id == (msg["voiceId"] || ctx.voiceId)))

      embedding_ref =
        if selected_voice && selected_voice.unlocked,
          do: selected_voice.embeddingRef,
          else: "af_heart"

      dub_enabled =
        cond do
          msg["dubEnabled"] != nil -> msg["dubEnabled"] == true
          req_mode in ["live_dub", "full_assist"] -> true
          true -> false
        end

      dub =
        Ai.process_applicant_turn(%{
          userId: ctx.userId,
          sourceText: spoken_text,
          sourceLang: to_string(msg["sourceLang"] || ctx.sourceLang || "id"),
          targetLang: to_string(msg["targetLang"] || ctx.targetLang || "en"),
          embeddingRef: embedding_ref,
          synthesizeAudio: dub_enabled
        })

      turn_id = msg["turnId"] || "app_#{System.system_time(:millisecond)}"

      messages = [
        %{
          "type" => "applicant_transcript",
          "turnId" => turn_id,
          "sourceText" => dub.sourceText,
          "translatedText" => dub.translatedText,
          "latencyMs" => stt_latency + dub.latencyMs
        }
      ]

      messages =
        if dub_enabled and dub.translatedText != "" do
          messages ++
            [
              %{
                "type" => "dubbed_audio_chunk",
                "turnId" => turn_id,
                "subtitle" => dub.translatedText,
                "audioBase64" => dub[:audioBase64] || nil,
                "audioMimeType" => dub[:audioMimeType] || nil,
                "ttsProvider" => dub.ttsProvider,
                "fallbackToBrowser" => dub.fallbackToBrowser,
                "voiceId" => (selected_voice && selected_voice.id) || "kokoro_af_heart"
              }
            ]
        else
          messages
        end

      {messages, state}
    end
  end

  defp handle_message(_msg, state), do: {[], state}

  defp to_number(value, default) do
    case value do
      number when is_number(number) ->
        number

      string when is_binary(string) ->
        case Float.parse(string) do
          {number, _} -> number
          :error -> default
        end

      _ ->
        default
    end
  end
end
