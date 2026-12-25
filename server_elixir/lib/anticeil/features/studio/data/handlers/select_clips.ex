defmodule Anticeil.Features.Studio.Handlers.SelectClips do
  @moduledoc "Step agent: memilih momen klip dari transcript JSON."
  @behaviour Anticeil.Features.Studio.Domain.StepHandler

  alias Anticeil.Features.Studio.Clients.ClipSelector
  alias Anticeil.Features.Studio.Handlers.StepContext

  @impl true
  def run(step, context) do
    params = step["params"] || %{}

    transcript_path =
      params["transcriptPath"] ||
        StepContext.upstream_value(
          context,
          params["transcriptFrom"],
          params["transcriptKey"] || "transcriptPath"
        )

    with path when is_binary(path) <- transcript_path,
         {:ok, content} <- File.read(path),
         {:ok, transcript} <- Jason.decode(content) do
      case ClipSelector.select(transcript, %{
             "maxClips" => params["maxClips"] || 3,
             "minSeconds" => params["minSeconds"],
             "maxSeconds" => params["maxSeconds"]
           }) do
        {:ok, clips} -> {:ok, %{"clips" => clips, "count" => length(clips)}}
        {:error, reason} -> {:error, reason}
      end
    else
      _ -> {:error, :missing_transcript}
    end
  end
end
