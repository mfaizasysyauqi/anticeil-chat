defmodule Anticeil.Features.Studio.Handlers.CutSelectedClips do
  @moduledoc "Step render: memotong setiap klip pilihan LLM menjadi file terpisah."
  @behaviour Anticeil.Features.Studio.Domain.StepHandler

  alias Anticeil.Features.Studio.Handlers.{Media, StepContext}

  @impl true
  def run(step, context) do
    params = step["params"] || %{}

    clips =
      params["clips"] || StepContext.upstream_value(context, params["clipsFrom"], "clips") || []

    video_path = params["inputPath"] || StepContext.input_value(context, "videoPath")
    aspect = params["aspect"] || StepContext.input_value(context, "aspect")

    cond do
      video_path in [nil, ""] ->
        {:error, :missing_video_input}

      not is_list(clips) or clips == [] ->
        {:error, :missing_clips}

      true ->
        cut_all(step, context, clips, video_path, aspect)
    end
  end

  defp cut_all(step, context, clips, video_path, aspect) do
    run_id = to_string(get_in(context, ["run", "id"]) || "run")
    dir = Path.join([Media.work_dir(), run_id, step["step_id"]])
    File.mkdir_p!(dir)
    params = step["params"] || %{}
    segments = transcript_segments(params, context)
    subtitles_enabled = subtitles_enabled?(params, context)
    camera_motion = params["cameraMotion"] || StepContext.input_value(context, "cameraMotion")

    dimensions =
      case Map.get(Media.aspect_presets(), to_string(aspect)) do
        {width, height} ->
          {width, height}

        nil ->
          case Media.probe_dimensions(video_path) do
            {:ok, dims} -> dims
            _ -> {1080, 1920}
          end
      end

    subtitle_opts = %{
      "position" =>
        params["subtitlePosition"] || StepContext.input_value(context, "subtitlePosition"),
      "style" => params["subtitleStyle"] || StepContext.input_value(context, "subtitleStyle"),
      "maxWords" =>
        params["subtitleMaxWords"] || StepContext.input_value(context, "subtitleMaxWords") || 3,
      "highlight" => highlight_enabled?(params, context),
      "yPercent" =>
        params["subtitleYPercent"] || StepContext.input_value(context, "subtitleYPercent"),
      "ySegments" =>
        params["subtitleYSegments"] || StepContext.input_value(context, "subtitleYSegments") || [],
      "align" => params["subtitleAlign"] || StepContext.input_value(context, "subtitleAlign"),
      "animation" =>
        params["subtitleAnimation"] || StepContext.input_value(context, "subtitleAnimation"),
      "fontFamily" =>
        params["subtitleFontFamily"] || StepContext.input_value(context, "subtitleFontFamily"),
      "fontScale" =>
        params["subtitleFontScale"] || StepContext.input_value(context, "subtitleFontScale"),
      "fontWeight" =>
        params["subtitleFontWeight"] || StepContext.input_value(context, "subtitleFontWeight"),
      "fontStyle" =>
        params["subtitleFontStyle"] || StepContext.input_value(context, "subtitleFontStyle"),
      "dimensions" => dimensions
    }

    results =
      clips
      |> Enum.with_index(1)
      |> Enum.map(fn {clip, index} ->
        output = Path.join(dir, "clip-#{index}.mp4")
        start_seconds = to_float(clip["start"])
        duration = to_float(clip["end"]) - start_seconds

        case Media.cut_clip(video_path, start_seconds, duration, output, %{
               "aspect" => aspect,
               "cameraMotion" => camera_motion
             }) do
          {:ok, result} ->
            with {:ok, final_path, subtitle_path} <-
                   burn_clip(
                     result["clipPath"],
                     segments,
                     start_seconds,
                     duration,
                     dir,
                     index,
                     subtitles_enabled,
                     subtitle_opts
                   ) do
              Map.merge(result, %{
                "index" => index,
                "title" => clip["title"] || "Clip #{index}",
                "hook" => clip["hook"],
                "viralityScore" => clip["viralityScore"],
                "reason" => clip["reason"],
                "clipPath" => final_path,
                "rawClipPath" => result["clipPath"],
                "subtitlePath" => subtitle_path
              })
            else
              {:error, reason} -> %{"index" => index, "error" => inspect(reason)}
            end

          {:error, reason} ->
            %{"index" => index, "error" => inspect(reason)}
        end
      end)

    case Enum.filter(results, &Map.has_key?(&1, "error")) do
      [] -> {:ok, %{"clips" => results, "count" => length(results)}}
      failed -> {:error, {:cut_failed, failed}}
    end
  end

  defp subtitles_enabled?(params, context) do
    case params["subtitles"] do
      nil -> StepContext.input_value(context, "subtitles") != false
      value -> value == true
    end
  end

  defp highlight_enabled?(params, context) do
    case params["subtitleHighlight"] do
      nil -> StepContext.input_value(context, "subtitleHighlight") == true
      value -> value == true
    end
  end

  defp transcript_segments(params, context) do
    params["segments"] ||
      StepContext.upstream_value(context, params["transcriptFrom"], "segments") ||
      []
  end

  defp burn_clip(clip_path, _segments, _offset, _duration, _dir, _index, false, _opts),
    do: {:ok, clip_path, nil}

  defp burn_clip(clip_path, segments, offset, duration, dir, index, true, opts)
       when is_list(segments) do
    overlapping =
      segments
      |> Enum.filter(fn segment ->
        to_float(segment["end"]) > offset and to_float(segment["start"]) < offset + duration
      end)
      |> Enum.map(fn segment ->
        %{
          "start" => max(to_float(segment["start"]) - offset, 0),
          "end" => max(to_float(segment["end"]) - offset, 0),
          "text" => segment["text"]
        }
      end)
      |> Enum.reject(&(&1["text"] in [nil, ""]))

    if overlapping == [] do
      {:ok, clip_path, nil}
    else
      subtitle_path = Path.join(dir, "clip-#{index}.ass")
      {width, height} = opts["dimensions"] || {1080, 1920}

      File.write!(
        subtitle_path,
        Anticeil.Features.Studio.Handlers.Subtitles.to_ass(overlapping, %{
          "maxWords" => opts["maxWords"],
          "position" => opts["position"],
          "style" => opts["style"],
          "highlight" => opts["highlight"] == true,
          "yPercent" => opts["yPercent"],
          "ySegments" => opts["ySegments"] || [],
          "align" => opts["align"],
          "animation" => opts["animation"],
          "offsetSeconds" => offset,
          "fontFamily" => opts["fontFamily"],
          "fontScale" => opts["fontScale"],
          "fontWeight" => opts["fontWeight"],
          "fontStyle" => opts["fontStyle"],
          "width" => width,
          "height" => height
        })
      )

      burned_path = Path.join(dir, "clip-#{index}-sub.mp4")

      case Media.burn_subtitles(clip_path, subtitle_path, burned_path, opts) do
        {:ok, _} -> {:ok, burned_path, subtitle_path}
        {:error, reason} -> {:error, reason}
      end
    end
  end

  defp to_float(value) when is_number(value), do: value / 1

  defp to_float(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 0
    end
  end

  defp to_float(_value), do: 0
end
