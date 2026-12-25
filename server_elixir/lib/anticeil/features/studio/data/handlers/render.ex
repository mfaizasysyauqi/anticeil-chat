defmodule Anticeil.Features.Studio.Handlers.Render do
  @moduledoc "Handler step render: memetakan params template ke operasi media ffmpeg."

  @behaviour Anticeil.Features.Studio.Domain.StepHandler

  alias Anticeil.Features.Studio.Handlers.{Media, StepContext}

  @impl true
  def run(step, context) do
    params = step["params"] || %{}
    action = params["action"] || "extract_audio"

    if action not in Media.allowed_actions() do
      {:error, {:unsupported_action, action}}
    else
      input_path = input_path(params, context)
      output_path = output_path(step, params, action, context)
      File.mkdir_p!(Path.dirname(output_path))

      case action do
        "extract_audio" ->
          Media.extract_audio(input_path, output_path)

        "cut_clip" ->
          Media.cut_clip(
            input_path,
            params["start"] || get_in(context, ["input", "start"]) || 0,
            params["duration"] || get_in(context, ["input", "duration"]) || 5,
            output_path,
            %{
              "aspect" => params["aspect"] || get_in(context, ["input", "aspect"]),
              "cameraMotion" =>
                params["cameraMotion"] || get_in(context, ["input", "cameraMotion"])
            }
          )

        "burn_subtitles" ->
          Media.burn_subtitles(input_path, subtitle_path(params, context), output_path)
      end
    end
  end

  defp input_path(params, context) do
    params["inputPath"] ||
      get_in(context, ["input", "videoPath"]) ||
      StepContext.upstream_value(context, params["inputFrom"], params["inputKey"])
  end

  defp subtitle_path(params, context) do
    params["subtitlePath"] ||
      StepContext.upstream_value(
        context,
        params["subtitleFrom"],
        params["subtitleKey"] || "subtitlePath"
      )
  end

  defp output_path(step, params, action, context) do
    params["outputPath"] ||
      Path.join([
        Media.work_dir(),
        to_string(get_in(context, ["run", "id"])),
        "#{step["step_id"]}-#{action}#{extension(action)}"
      ])
  end

  defp extension("extract_audio"), do: ".m4a"
  defp extension(_action), do: ".mp4"
end
