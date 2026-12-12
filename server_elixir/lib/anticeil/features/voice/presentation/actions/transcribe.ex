defmodule Anticeil.Features.Voice.Presentation.Actions.Transcribe do
  alias Anticeil.Features.Voice.Presentation.Actions.Support

  def transcribe(conn, body) do
    Support.with_user(conn, fn _user_id, conn ->
      raw_base64 = body["audioBase64"] |> to_string() |> String.trim()

      if raw_base64 == "" do
        conn
        |> Plug.Conn.put_status(400)
        |> Phoenix.Controller.json(%{
          error: "AUDIO_EMPTY",
          message: "Data audio tidak ditemukan."
        })
      else
        pure_base64 =
          if String.contains?(raw_base64, ","),
            do: raw_base64 |> String.split(",") |> List.last(),
            else: raw_base64

        case Support.decode_base64(pure_base64) do
          {:ok, audio} when byte_size(audio) < 100 ->
            conn
            |> Plug.Conn.put_status(400)
            |> Phoenix.Controller.json(%{
              error: "AUDIO_TOO_SHORT",
              message: "Rekaman suara terlalu singkat."
            })

          {:ok, audio} when byte_size(audio) > 25 * 1024 * 1024 ->
            conn
            |> Plug.Conn.put_status(413)
            |> Phoenix.Controller.json(%{
              error: "AUDIO_TOO_LARGE",
              message: "Ukuran audio melebihi batas 25MB."
            })

          {:ok, audio} ->
            do_transcribe(conn, body, audio)

          :error ->
            conn
            |> Plug.Conn.put_status(400)
            |> Phoenix.Controller.json(%{
              error: "AUDIO_EMPTY",
              message: "Data audio tidak ditemukan."
            })
        end
      end
    end)
  end

  defp do_transcribe(conn, body, audio) do
    provider = body["provider"] |> to_string() |> String.trim() |> String.downcase()
    client_key = body["apiKey"] |> to_string() |> String.trim()

    target =
      cond do
        provider == "openai" and (client_key != "" or Anticeil.Config.Env.openai_api_key() != "") ->
          safe_base =
            Anticeil.Features.Voice.Ai.Endpoint.resolve_safe_ai_endpoint_base(
              body["baseUrl"],
              Anticeil.Features.Voice.Ai.Providers.openai_chat_base(),
              client_key == ""
            )

          %{
            endpoint: Support.ensure_transcriptions_path(safe_base),
            key: Support.pick_key(client_key, Anticeil.Config.Env.openai_api_key()),
            model: "whisper-1"
          }

        provider == "groq" and (client_key != "" or Anticeil.Config.Env.groq_api_key() != "") ->
          safe_base =
            Anticeil.Features.Voice.Ai.Endpoint.resolve_safe_ai_endpoint_base(
              body["baseUrl"],
              Anticeil.Features.Voice.Ai.Providers.groq_chat_base(),
              client_key == ""
            )

          %{
            endpoint: Support.ensure_transcriptions_path(safe_base),
            key: Support.pick_key(client_key, Anticeil.Config.Env.groq_api_key()),
            model: "whisper-large-v3-turbo"
          }

        Anticeil.Config.Env.groq_api_key() != "" ->
          %{
            endpoint:
              Anticeil.Features.Voice.Ai.Providers.groq_chat_base() <> "/audio/transcriptions",
            key: Anticeil.Config.Env.groq_api_key(),
            model: "whisper-large-v3-turbo"
          }

        Anticeil.Config.Env.openai_api_key() != "" ->
          %{
            endpoint:
              Anticeil.Features.Voice.Ai.Providers.openai_chat_base() <> "/audio/transcriptions",
            key: Anticeil.Config.Env.openai_api_key(),
            model: "whisper-1"
          }

        true ->
          nil
      end

    if is_nil(target) do
      conn
      |> Plug.Conn.put_status(400)
      |> Phoenix.Controller.json(%{
        error: "STT_KEY_MISSING",
        message: "API Key Groq atau OpenAI belum tersedia untuk transkripsi suara Whisper."
      })
    else
      mime = body["mimeType"] |> to_string() |> String.split(";") |> List.first() |> String.trim()
      mime = if mime == "", do: "audio/webm", else: mime

      ext =
        cond do
          String.contains?(mime, "mp4") or String.contains?(mime, "m4a") -> "m4a"
          String.contains?(mime, "ogg") -> "ogg"
          String.contains?(mime, "wav") -> "wav"
          String.contains?(mime, "mpeg") -> "mp3"
          true -> "webm"
        end

      filename = body["fileName"] || "audio-#{System.system_time(:millisecond)}.#{ext}"

      fields =
        [
          {:file, "file", filename, mime, audio},
          {"model", target.model},
          {"response_format", "json"}
        ]
        |> then(fn fields ->
          language = body["language"] |> to_string() |> String.trim()

          if Regex.match?(~r/^[a-z]{2}$/i, language) do
            fields ++ [{"language", String.downcase(language)}]
          else
            fields
          end
        end)

      {multipart_body, content_type} = Support.build_multipart(fields)

      case Req.post(target.endpoint,
             body: multipart_body,
             headers: [{"authorization", "Bearer #{target.key}"}, {"content-type", content_type}],
             decode_body: false,
             receive_timeout: 120_000,
             retry: false
           ) do
        {:ok, %Req.Response{status: status, body: response_body}} ->
          data = Support.decode_json(response_body)

          if status >= 400 do
            mapped_status = if status in 400..499, do: status, else: 502

            conn
            |> Plug.Conn.put_status(mapped_status)
            |> Phoenix.Controller.json(%{
              error: "WHISPER_UPSTREAM_ERROR",
              message: get_in(data, ["error", "message"]) || "Whisper API error (HTTP #{status})"
            })
          else
            Phoenix.Controller.json(conn, %{
              text: String.trim(to_string(data["text"] || "")),
              model: target.model
            })
          end

        {:error, error} ->
          Support.send_error_reply(conn, error, "Gagal memproses transkripsi audio.")
      end
    end
  end
end
