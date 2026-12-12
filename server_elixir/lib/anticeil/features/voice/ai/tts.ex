defmodule AnticeilChatApi.Features.Voice.Ai.Tts do
  alias AnticeilChatApi.Config.Env
  alias AnticeilChatApi.Features.Voice.{HttpUpstreamError, Types}
  alias AnticeilChatApi.Features.Voice.Ai.Providers

  def synthesize_tts_audio(params) do
    clean = params[:text] |> to_string() |> String.trim()

    if clean == "" do
      raise HttpUpstreamError,
        status_code: 400,
        code: "TTS_EMPTY_TEXT",
        message: "Teks dubbing kosong."
    end

    case to_string(params[:engine] || "openai") do
      "openai" ->
        synthesize_openai(clean, params)

      "elevenlabs" ->
        synthesize_elevenlabs(clean, params)

      _ ->
        raise HttpUpstreamError,
          status_code: 400,
          code: "UNSUPPORTED_TTS_ENGINE",
          message: "Engine TTS server hanya mendukung openai atau elevenlabs."
    end
  end

  defp synthesize_openai(text, params) do
    key =
      case params[:apiKey] |> to_string() |> String.trim() do
        "" -> Env.openai_api_key()
        value -> value
      end

    if key == "" do
      raise HttpUpstreamError,
        status_code: 400,
        code: "OPENAI_KEY_MISSING",
        message: "API Key OpenAI belum dikonfigurasi untuk OpenAI TTS."
    end

    response =
      Req.post("#{Providers.openai_chat_base()}/audio/speech",
        json: %{model: "tts-1", voice: "nova", input: text},
        headers: [{"authorization", "Bearer #{key}"}],
        decode_body: false,
        receive_timeout: 60_000,
        retry: false
      )

    case response do
      {:ok, %Req.Response{status: status, body: body}} when status < 400 ->
        %{audioBase64: Base.encode64(body), mimeType: "audio/mpeg"}

      {:ok, %Req.Response{status: status, body: body}} ->
        error = decode_json(body)

        raise HttpUpstreamError,
          status_code: if(status < 500, do: status, else: 502),
          code: "OPENAI_TTS_ERROR",
          message: get_in(error, ["error", "message"]) || "OpenAI TTS error (HTTP #{status})"

      {:error, error} ->
        raise HttpUpstreamError,
          status_code: 502,
          code: "OPENAI_TTS_ERROR",
          message: Exception.message(error)
    end
  end

  defp synthesize_elevenlabs(text, params) do
    key =
      case params[:elevenLabsKey] |> to_string() |> String.trim() do
        "" -> Env.elevenlabs_api_key()
        value -> value
      end

    if key == "" do
      raise HttpUpstreamError,
        status_code: 400,
        code: "ELEVENLABS_KEY_MISSING",
        message: "API Key ElevenLabs belum diisi."
    end

    target_voice =
      case params[:voiceId] |> to_string() |> String.trim() do
        "" -> Types.default_elevenlabs_voice_id()
        value -> value
      end

    if not Regex.match?(~r/^[A-Za-z0-9_-]{1,64}$/, target_voice) do
      raise HttpUpstreamError,
        status_code: 400,
        code: "INVALID_VOICE_ID",
        message: "ID suara ElevenLabs tidak valid."
    end

    response =
      Req.post("https://api.elevenlabs.io/v1/text-to-speech/#{URI.encode_www_form(target_voice)}",
        json: %{text: text, model_id: "eleven_multilingual_v2"},
        headers: [{"xi-api-key", key}],
        decode_body: false,
        receive_timeout: 60_000,
        retry: false
      )

    case response do
      {:ok, %Req.Response{status: status, body: body}} when status < 400 ->
        %{audioBase64: Base.encode64(body), mimeType: "audio/mpeg"}

      {:ok, %Req.Response{status: status, body: body}} ->
        error = decode_json(body)

        raise HttpUpstreamError,
          status_code: if(status < 500, do: status, else: 502),
          code: "ELEVENLABS_TTS_ERROR",
          message: get_in(error, ["detail", "message"]) || "ElevenLabs TTS error (HTTP #{status})"

      {:error, error} ->
        raise HttpUpstreamError,
          status_code: 502,
          code: "ELEVENLABS_TTS_ERROR",
          message: Exception.message(error)
    end
  end

  defp decode_json(body) when is_binary(body) do
    case Jason.decode(body) do
      {:ok, decoded} -> decoded
      _ -> %{}
    end
  end

  defp decode_json(body) when is_map(body), do: body
  defp decode_json(_), do: %{}
end
