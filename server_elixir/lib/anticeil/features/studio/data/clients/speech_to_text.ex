defmodule Anticeil.Features.Studio.Clients.SpeechToText do
  @moduledoc "Klien STT via OmniRoute (Groq Whisper) dengan fallback Groq/OpenAI langsung."

  alias Anticeil.Config.Env

  @request_timeout_ms 180_000

  def transcribe(audio_path, opts \\ %{}) do
    case Application.get_env(:anticeil_chat_api, :studio_stt_client) do
      fun when is_function(fun, 2) -> fun.(audio_path, opts)
      _ -> transcribe_with_provider(audio_path, opts)
    end
  end

  def configured? do
    is_function(Application.get_env(:anticeil_chat_api, :studio_stt_client), 2) or
      Env.local_stt_url() != "" or Env.omniroute_api_key() != "" or Env.groq_api_key() != "" or
      Env.openai_api_key() != ""
  end

  defp transcribe_with_provider(audio_path, opts) do
    cond do
      Env.local_stt_url() != "" ->
        transcribe_openai_compatible(
          "#{Env.local_stt_url()}/v1/audio/transcriptions",
          "local",
          Env.local_stt_model(),
          audio_path,
          opts
        )

      Env.omniroute_api_key() != "" ->
        transcribe_openai_compatible(
          "#{Env.omniroute_base_url()}/audio/transcriptions",
          Env.omniroute_api_key(),
          Env.omniroute_stt_model(),
          audio_path,
          opts
        )

      Env.groq_api_key() != "" ->
        transcribe_openai_compatible(
          "https://api.groq.com/openai/v1/audio/transcriptions",
          Env.groq_api_key(),
          "whisper-large-v3-turbo",
          audio_path,
          opts
        )

      Env.openai_api_key() != "" ->
        transcribe_openai_compatible(
          "https://api.openai.com/v1/audio/transcriptions",
          Env.openai_api_key(),
          "whisper-1",
          audio_path,
          opts
        )

      true ->
        {:error, :stt_not_configured}
    end
  end

  defp transcribe_openai_compatible(url, key, model, audio_path, opts) do
    with {:ok, audio} <- File.read(audio_path) do
      fields =
        [
          {:file, "file", Path.basename(audio_path), content_type(audio_path), audio},
          {"model", model},
          {"response_format", "verbose_json"}
        ] ++ language_fields(opts["language"])

      {body, content_type} = Anticeil.Core.Multipart.build(fields)

      task =
        Task.async(fn ->
          try do
            Req.post(url,
              body: body,
              headers: [
                {"authorization", "Bearer #{key}"},
                {"content-type", content_type}
              ],
              receive_timeout: @request_timeout_ms,
              retry: false
            )
          rescue
            error -> {:error, Exception.message(error)}
          end
        end)

      case Task.yield(task, @request_timeout_ms) || Task.shutdown(task, :brutal_kill) do
        {:ok, {:ok, %{status: status, body: body}}} when status < 400 and is_map(body) ->
          {:ok,
           %{
             "text" => to_string(body["text"] || ""),
             "segments" => normalize_segments(body["segments"]),
             "language" => body["language"]
           }}

        {:ok, {:ok, %{status: status, body: body}}} ->
          {:error, {:stt_failed, status, body}}

        {:ok, {:error, reason}} ->
          {:error, reason}

        _timeout ->
          {:error, :stt_timeout}
      end
    end
  end

  defp language_fields(language) when language in [nil, ""], do: []
  defp language_fields(language), do: [{"language", language}]

  defp content_type(path) do
    case path |> Path.extname() |> String.downcase() do
      ".wav" -> "audio/wav"
      ".m4a" -> "audio/mp4"
      ".mp3" -> "audio/mpeg"
      ".ogg" -> "audio/ogg"
      ".webm" -> "audio/webm"
      ".flac" -> "audio/flac"
      _ -> "application/octet-stream"
    end
  end

  defp normalize_segments(segments) when is_list(segments) do
    Enum.map(segments, fn segment ->
      %{
        "start" => to_number(segment["start"]),
        "end" => to_number(segment["end"]),
        "text" => String.trim(to_string(segment["text"] || ""))
      }
    end)
  end

  defp normalize_segments(_segments), do: []

  defp to_number(value) when is_number(value), do: value

  defp to_number(value) when is_binary(value),
    do:
      (case Float.parse(value) do
         {n, _} -> n
         :error -> 0
       end)

  defp to_number(_value), do: 0
end
