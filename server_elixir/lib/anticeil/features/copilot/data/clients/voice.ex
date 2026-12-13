defmodule Anticeil.Features.Copilot.Ai.Voice do
  @omniroute_stt_model "groq/whisper-large-v3-turbo"

  def omniroute_stt_model, do: @omniroute_stt_model

  alias Anticeil.Features.Copilot.Ai.Support
  alias Anticeil.Config.Env
  alias Anticeil.Core.Multipart
  alias Anticeil.Features.Copilot.Db
  alias Anticeil.Features.Copilot.{Entitlement, Types, Utils}

  def resolve_voice_playback_params(embedding_ref) do
    raw =
      case embedding_ref |> to_string() |> String.trim() do
        "" -> "af_heart"
        value -> value
      end

    if not String.starts_with?(raw, "clone:") do
      %{kind: :preset, cloneRef: "", voiceRef: raw, speed: 1.0}
    else
      parts = String.split(raw, ":")
      base_voice = Enum.at(parts, 1)
      style = Enum.at(parts, 2)

      voice_ref =
        if base_voice && Map.has_key?(Types.kokoro_to_openai_voice_map(), base_voice),
          do: base_voice,
          else: "bm_daniel"

      speed = if style == "warm", do: 0.94, else: if(style == "crisp", do: 1.06, else: 1.0)
      %{kind: :clone, cloneRef: raw, voiceRef: voice_ref, speed: speed}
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
          Entitlement.record_copilot_api_spend_usd(params[:userId], 0.00025)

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
      %{kind: kind, cloneRef: clone_ref, voiceRef: voice_ref, speed: speed} =
        resolve_voice_playback_params(params[:embeddingRef])

      clone_result =
        if kind == :clone do
          synthesize_cloned_speech(%{
            text: clean_text,
            cloneRef: clone_ref,
            language: params[:language] || "id"
          })
        end

      case clone_result do
        %{audioBase64: _} = cloned -> cloned
        _ -> synthesize_kokoro_preset(clean_text, voice_ref, speed, params[:userId])
      end
    end
  end

  defp synthesize_kokoro_preset(clean_text, voice_ref, speed, user_id) do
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
                Entitlement.record_copilot_api_spend_usd(user_id, 0.0001)

                %{
                  audio: body,
                  mime: Support.header_value(headers, "content-type") || "audio/flac"
                }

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
            %{ttsProvider: "browser_fallback", fallbackToBrowser: true}
        end
    end
  end

  defp synthesize_cloned_speech(%{text: text, cloneRef: clone_ref, language: language}) do
    url = Env.clone_tts_url()

    sample =
      if url == "" do
        nil
      else
        Db.fetch_voice_profile_sample(clone_ref)
      end

    if url == "" or sample == nil do
      nil
    else
      body = %{
        model: Env.clone_tts_model(),
        input: text,
        language: language,
        referenceAudio: sample.audioBase64,
        referenceMimeType: sample.contentType
      }

      case Req.post("#{url}/v1/audio/speech",
             json: body,
             receive_timeout: Env.clone_tts_timeout_ms(),
             retry: false
           ) do
        {:ok, %{status: status, body: audio, headers: headers}}
        when status < 400 and is_binary(audio) and byte_size(audio) > 100 ->
          %{
            audioBase64: Base.encode64(audio),
            audioMimeType: Support.header_value(headers, "content-type") || "audio/wav",
            ttsProvider: "clone_open_source",
            fallbackToBrowser: false
          }

        _ ->
          nil
      end
    end
  rescue
    _ -> nil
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
        %{audio: response_body, mime: Support.header_value(response_headers, "content-type")}

      _ ->
        nil
    end
  end
end
