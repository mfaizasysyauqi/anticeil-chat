defmodule Anticeil.Features.Studio.Handlers.Transcribe do
  @moduledoc "Step connector: transkripsi audio menjadi transcript JSON di work dir."
  @behaviour Anticeil.Features.Studio.Domain.StepHandler

  alias Anticeil.Features.Studio.Clients.SpeechToText
  alias Anticeil.Features.Studio.Handlers.{Media, StepContext}

  @impl true
  def run(step, context) do
    params = step["params"] || %{}

    audio_path =
      params["inputPath"] ||
        StepContext.upstream_value(
          context,
          params["inputFrom"],
          params["inputKey"] || "audioPath"
        ) ||
        StepContext.input_value(context, "audioPath")

    if audio_path in [nil, ""] do
      {:error, :missing_audio_input}
    else
      StepContext.log(context, "Mengirim audio #{file_size_mb(audio_path)} MB ke layanan STT")

      case SpeechToText.transcribe(audio_path, %{"language" => params["language"]}) do
        {:ok, transcript} ->
          StepContext.log(
            context,
            "Transkripsi selesai: #{length(transcript["segments"] || [])} segmen"
          )

          persist(step, context, transcript)

        {:error, reason} ->
          StepContext.log(context, "STT gagal: #{inspect(reason)}", "error")
          {:error, reason}
      end
    end
  end

  defp file_size_mb(path) do
    case File.stat(path) do
      {:ok, %{size: size}} -> Float.round(size / 1_048_576, 1)
      _ -> 0
    end
  end

  defp persist(step, context, transcript) do
    run_id = to_string(get_in(context, ["run", "id"]) || "run")
    path = Path.join([Media.work_dir(), run_id, "#{step["step_id"]}-transcript.json"])
    File.mkdir_p!(Path.dirname(path))
    File.write!(path, Jason.encode!(transcript))

    {:ok,
     %{
       "transcriptPath" => path,
       "text" => transcript["text"],
       "segments" => transcript["segments"],
       "language" => transcript["language"]
     }}
  end
end
