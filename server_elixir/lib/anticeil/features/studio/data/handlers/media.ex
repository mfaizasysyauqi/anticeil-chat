defmodule Anticeil.Features.Studio.Handlers.Media do
  @moduledoc "Operasi media ffmpeg untuk step render studio (ekstrak audio, potong klip, burn subtitle)."

  alias Anticeil.Shared.Compute.RustBridge

  @render_timeout 180_000

  @allowed_actions ~w(extract_audio cut_clip burn_subtitles)
  @allowed_upload_extensions ~w(.mp4 .mov .mkv .webm .avi .m4v)
  @aspect_presets %{
    "9:16" => {1080, 1920},
    "16:9" => {1920, 1080},
    "1:1" => {1080, 1080},
    "4:5" => {1080, 1350}
  }
  @subtitle_positions %{"bottom" => 2, "center" => 5, "top" => 8}
  @subtitle_styles %{
    "clean" =>
      "FontName=Inter,FontSize=18,Bold=0,PrimaryColour=&H00FFFFFF,OutlineColour=&H80000000,Outline=1,Shadow=1,MarginV=60",
    "bold" =>
      "FontName=Inter,FontSize=22,Bold=1,PrimaryColour=&H0000FFFF,OutlineColour=&H00000000,Outline=3,Shadow=2,MarginV=80",
    "minimal" =>
      "FontName=Inter,FontSize=16,Bold=0,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,Outline=0,Shadow=0,MarginV=40",
    "pop" =>
      "FontName=Inter,FontSize=24,Bold=1,PrimaryColour=&H0000FFFF,OutlineColour=&H00000000,Outline=4,Shadow=0,MarginV=80",
    "box" =>
      "FontName=Inter,FontSize=20,Bold=1,PrimaryColour=&H00FFFFFF,BackColour=&H80000000,BorderStyle=3,Outline=0,Shadow=0,MarginV=70",
    "neon" =>
      "FontName=Inter,FontSize=20,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00FFFF00,Outline=3,Shadow=1,MarginV=70",
    "outline" =>
      "FontName=Inter,FontSize=20,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,Outline=3,Shadow=0,MarginV=70",
    "highlight" =>
      "FontName=Inter,FontSize=20,Bold=1,PrimaryColour=&H00000000,BackColour=&H0000FFFF,BorderStyle=3,Outline=0,Shadow=0,MarginV=70",
    "shadow" =>
      "FontName=Inter,FontSize=20,Bold=0,PrimaryColour=&H00FFFFFF,OutlineColour=&H80000000,Outline=0,Shadow=3,MarginV=60",
    "serif" =>
      "FontName=Georgia,FontSize=20,Bold=0,PrimaryColour=&H00FFFFFF,OutlineColour=&H80000000,Outline=1,Shadow=1,MarginV=60",
    "glow" =>
      "FontName=Inter,FontSize=21,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00FF00FF,Outline=3,Shadow=2,MarginV=70",
    "caps" =>
      "FontName=Inter,FontSize=22,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,Outline=2,Shadow=1,Spacing=1.5,MarginV=70",
    "soft" =>
      "FontName=Inter,FontSize=19,Bold=0,PrimaryColour=&H00FFFFFF,BackColour=&H66000000,BorderStyle=3,Outline=6,Shadow=0,MarginV=80",
    "cinema" =>
      "FontName=Georgia,FontSize=21,Bold=0,Italic=1,PrimaryColour=&H00E0E0FF,OutlineColour=&H80000000,Outline=1,Shadow=1,MarginV=60"
  }

  def allowed_actions, do: @allowed_actions

  def aspect_presets, do: @aspect_presets

  def subtitle_style_properties(spec) do
    @subtitle_styles
    |> Map.get(to_string(spec || "clean"), @subtitle_styles["clean"])
    |> String.split(",")
    |> Enum.reduce(%{}, fn pair, acc ->
      case String.split(pair, "=", parts: 2) do
        [key, value] -> Map.put(acc, String.trim(key), String.trim(value))
        _ -> acc
      end
    end)
  end

  def subtitle_force_style(opts \\ %{}) do
    alignment = Map.get(@subtitle_positions, to_string(opts["position"] || "bottom"), 2)

    base =
      Map.get(@subtitle_styles, to_string(opts["style"] || "clean"), @subtitle_styles["clean"])

    "#{base},Alignment=#{alignment}"
  end

  def allowed_upload_extensions, do: @allowed_upload_extensions

  def store_upload(%Plug.Upload{path: source, filename: filename}, user_id) do
    ext = filename |> Path.extname() |> String.downcase()

    cond do
      ext not in @allowed_upload_extensions ->
        {:error, {:unsupported_file_type, ext}}

      not File.exists?(source) ->
        {:error, :upload_not_found}

      true ->
        dir = Path.join([work_dir(), "uploads", to_string(user_id)])
        File.mkdir_p!(dir)
        target = Path.join(dir, "#{Anticeil.Core.Ids.generate_ap_id()}#{ext}")

        case File.cp(source, target) do
          :ok -> {:ok, %{"path" => target, "filename" => filename}}
          {:error, reason} -> {:error, reason}
        end
    end
  end

  def store_upload(_upload, _user_id), do: {:error, :invalid_upload}

  def work_dir do
    Path.join(System.tmp_dir!(), "anticeil_studio")
  end

  def ensure_work_dir do
    dir = work_dir()
    File.mkdir_p!(dir)
    dir
  end

  def run_action(action, params) do
    cond do
      action not in @allowed_actions ->
        {:error, {:unsupported_action, action}}

      System.find_executable("ffmpeg") == nil ->
        {:error, :ffmpeg_unavailable}

      true ->
        dispatch(action, params)
    end
  end

  def extract_audio(input, output) do
    with :ok <- safe_input(input),
         :ok <- safe_output(output) do
      case rust_render("studio.extract_audio", %{"inputPath" => input, "outputPath" => output}) do
        {:ok, %{"audioPath" => _path}} -> {:ok, %{"audioPath" => output}}
        _rust_error -> extract_audio_local(input, output)
      end
    end
  end

  defp extract_audio_local(input, output) do
    with :ok <- safe_input(input),
         :ok <- safe_output(output),
         :ok <-
           run_ffmpeg([
             "-y",
             "-i",
             input,
             "-vn",
             "-acodec",
             "aac",
             "-b:a",
             "48k",
             "-ar",
             "16000",
             "-ac",
             "1",
             output
           ]) do
      {:ok, %{"audioPath" => output}}
    end
  end

  def cut_clip(input, start_seconds, duration_seconds, output, opts \\ %{}) do
    aspect = opts["aspect"]
    camera_motion = opts["cameraMotion"]

    with :ok <- safe_input(input),
         :ok <- safe_output(output),
         {start, ""} <- Float.parse(to_string(start_seconds)),
         {duration, ""} <- Float.parse(to_string(duration_seconds)) do
      payload = %{
        "inputPath" => input,
        "outputPath" => output,
        "start" => start,
        "duration" => duration,
        "aspect" => aspect,
        "cameraMotion" => camera_motion
      }

      case rust_render("studio.cut_clip", payload) do
        {:ok, %{"clipPath" => _path}} ->
          {:ok,
           %{
             "clipPath" => output,
             "start" => start,
             "duration" => duration,
             "aspect" => aspect,
             "cameraMotion" => camera_motion
           }}

        _rust_error ->
          cut_clip_local(input, start_seconds, duration_seconds, output, opts)
      end
    else
      :error -> {:error, :invalid_time_range}
      {:error, _} = error -> error
      _ -> {:error, :invalid_time_range}
    end
  end

  defp cut_clip_local(input, start_seconds, duration_seconds, output, opts) do
    aspect = opts["aspect"]

    with :ok <- safe_input(input),
         :ok <- safe_output(output),
         {start, ""} <- Float.parse(to_string(start_seconds)),
         {duration, ""} <- Float.parse(to_string(duration_seconds)),
         :ok <-
           run_ffmpeg(
             cut_args(input, start, duration, output, aspect, opts["cameraMotion"])
           ) do
      {:ok, %{"clipPath" => output, "start" => start, "duration" => duration, "aspect" => aspect}}
    else
      :error -> {:error, :invalid_time_range}
      {:error, _} = error -> error
      _ -> {:error, :invalid_time_range}
    end
  end

  def burn_subtitles(input, subtitle, output, opts \\ %{}) do
    force_style = subtitle_force_style(opts)

    payload = %{
      "inputPath" => input,
      "subtitlePath" => subtitle,
      "outputPath" => output,
      "forceStyle" => force_style
    }

    with :ok <- safe_input(input),
         :ok <- safe_input(subtitle),
         :ok <- safe_output(output) do
      case rust_render("studio.burn_subtitles", payload) do
        {:ok, %{"videoPath" => _path}} -> {:ok, %{"videoPath" => output}}
        _rust_error -> burn_subtitles_local(input, subtitle, output, opts)
      end
    end
  end

  defp burn_subtitles_local(input, subtitle, output, opts) do
    force_style = subtitle_force_style(opts)

    filter =
      case Path.extname(to_string(subtitle)) do
        ".ass" -> "subtitles='#{Path.basename(subtitle)}'"
        _ -> "subtitles='#{Path.basename(subtitle)}':force_style='#{force_style}'"
      end

    with :ok <- safe_input(input),
         :ok <- safe_input(subtitle),
         :ok <- safe_output(output),
         :ok <-
           run_ffmpeg(
             [
               "-y",
               "-i",
               input,
               "-vf",
               filter,
               "-c:a",
               "copy",
               output
             ],
             cd: Path.dirname(subtitle)
           ) do
      {:ok, %{"videoPath" => output}}
    end
  end

  def artifact_file(output, key) when is_map(output) do
    path =
      if key in [nil, ""] do
        output |> Map.values() |> Enum.find(&is_binary/1)
      else
        fetch_path(output, parse_path(to_string(key)))
      end

    cond do
      not is_binary(path) -> {:error, :artifact_not_found}
      not safe_path?(path) -> {:error, :path_outside_work_dir}
      not File.exists?(path) -> {:error, :artifact_not_found}
      true -> {:ok, path, mime_for(path)}
    end
  end

  def artifact_file(_output, _key), do: {:error, :artifact_not_found}

  defp parse_path(key) do
    key
    |> String.split(".")
    |> Enum.flat_map(fn segment ->
      case Regex.run(~r/^([^\[\]]+)((?:\[\d+\])*)$/, segment) do
        [_, name, indexes] ->
          [name] ++
            (Regex.scan(~r/\[(\d+)\]/, indexes)
             |> Enum.map(fn [_, index] -> String.to_integer(index) end))

        _ ->
          [segment]
      end
    end)
  end

  defp fetch_path(value, []), do: value
  defp fetch_path(map, [key | rest]) when is_map(map), do: fetch_path(Map.get(map, key), rest)

  defp fetch_path(list, [index | rest]) when is_list(list),
    do: fetch_path(Enum.at(list, index), rest)

  defp fetch_path(_value, _path), do: nil

  def delete_file(path) do
    if safe_path?(path) and File.exists?(to_string(path)) do
      File.rm(path)
    else
      :ok
    end
  end

  def probe_duration(path) do
    case rust_render("studio.probe_duration", %{"path" => to_string(path)}) do
      {:ok, %{"duration" => duration}} when is_number(duration) -> {:ok, duration / 1}
      _rust_error -> probe_duration_local(path)
    end
  end

  defp probe_duration_local(path) do
    if System.find_executable("ffprobe") == nil do
      {:error, :ffprobe_unavailable}
    else
      args = [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        path
      ]

      case System.cmd("ffprobe", args, stderr_to_stdout: true) do
        {output, 0} ->
          case Float.parse(String.trim(output)) do
            {duration, _} -> {:ok, duration}
            :error -> {:error, :invalid_duration}
          end

        {output, code} ->
          {:error, {:ffprobe_failed, code, String.slice(output, 0, 600)}}
      end
    end
  end

  def probe_dimensions(path) do
    case rust_render("studio.probe_dimensions", %{"path" => to_string(path)}) do
      {:ok, %{"width" => width, "height" => height}} when is_integer(width) and is_integer(height) ->
        {:ok, {width, height}}

      _rust_error ->
        probe_dimensions_local(path)
    end
  end

  defp probe_dimensions_local(path) do
    if System.find_executable("ffprobe") == nil do
      {:error, :ffprobe_unavailable}
    else
      args = [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height",
        "-of",
        "csv=s=x:p=0",
        path
      ]

      case System.cmd("ffprobe", args, stderr_to_stdout: true) do
        {output, 0} ->
          case output |> String.trim() |> String.split("x") do
            [width, height] ->
              with {w, ""} <- Integer.parse(width),
                   {h, ""} <- Integer.parse(height) do
                {:ok, {w, h}}
              else
                _ -> {:error, :invalid_dimensions}
              end

            _ ->
              {:error, :invalid_dimensions}
          end

        {output, code} ->
          {:error, {:ffprobe_failed, code, String.slice(output, 0, 600)}}
      end
    end
  end

  defp dispatch("extract_audio", params),
    do: extract_audio(params["inputPath"], params["outputPath"])

  defp dispatch("cut_clip", params) do
    cut_clip(params["inputPath"], params["start"], params["duration"], params["outputPath"], %{
      "aspect" => params["aspect"],
      "cameraMotion" => params["cameraMotion"]
    })
  end

  defp dispatch("burn_subtitles", params) do
    burn_subtitles(params["inputPath"], params["subtitlePath"], params["outputPath"])
  end

  defp mime_for(path) do
    case path |> Path.extname() |> String.downcase() do
      ".mp4" -> "video/mp4"
      ".m4a" -> "audio/mp4"
      ".webm" -> "video/webm"
      ".wav" -> "audio/wav"
      ".mp3" -> "audio/mpeg"
      ".srt" -> "text/plain; charset=utf-8"
      ".json" -> "application/json"
      ".png" -> "image/png"
      ".webp" -> "image/webp"
      ".apng" -> "image/apng"
      _ -> "application/octet-stream"
    end
  end

  defp cut_args(input, start, duration, output, aspect, camera_motion) do
    base = ["-y", "-ss", to_string(start), "-t", to_string(duration), "-i", input]

    filter_args =
      case video_filter(aspect, camera_motion, duration) do
        nil -> []
        filter -> ["-vf", filter]
      end

    base ++ filter_args ++ ["-c:v", "libx264", "-preset", "veryfast", "-c:a", "aac", output]
  end

  defp video_filter(aspect, camera_motion, duration) do
    zoom =
      with {width, height} <- Map.get(@aspect_presets, to_string(aspect)),
           factor when is_binary(factor) <- zoom_factor(camera_motion, duration) do
        "scale=w='trunc(iw*#{factor}/2)*2':h='trunc(ih*#{factor}/2)*2':eval=frame,crop=#{width}:#{height}"
      else
        _ -> nil
      end

    [aspect_filter(aspect), zoom]
    |> Enum.reject(&is_nil/1)
    |> case do
      [] -> nil
      parts -> Enum.join(parts, ",")
    end
  end

  defp zoom_factor("zoom_in", duration), do: "(1+0.12*t/#{max(duration, 0.1)})"
  defp zoom_factor("zoom_out", duration), do: "(1.12-0.12*t/#{max(duration, 0.1)})"
  defp zoom_factor(_camera_motion, _duration), do: nil

  defp aspect_filter(aspect) do
    case Map.get(@aspect_presets, to_string(aspect)) do
      nil ->
        nil

      {width, height} ->
        "scale=#{width}:#{height}:force_original_aspect_ratio=increase,crop=#{width}:#{height}"
    end
  end

  defp run_ffmpeg(args, opts \\ []) do
    case System.cmd("ffmpeg", args, [stderr_to_stdout: true] ++ opts) do
      {_output, 0} ->
        :ok

      {output, code} ->
        {:error,
         {:ffmpeg_failed, code, String.slice(output, max(byte_size(output) - 1_200, 0), 1_200)}}
    end
  end

  defp rust_render(op, payload) do
    RustBridge.compute(op, payload, timeout: @render_timeout)
  catch
    kind, reason -> {:error, {kind, reason}}
  end

  defp safe_input(path) do
    cond do
      not safe_path?(path) -> {:error, :path_outside_work_dir}
      not File.exists?(to_string(path)) -> {:error, :input_not_found}
      true -> :ok
    end
  end

  defp safe_output(path) do
    if safe_path?(path), do: :ok, else: {:error, :path_outside_work_dir}
  end

  defp safe_path?(path) do
    expanded = Path.expand(to_string(path))
    base = Path.expand(work_dir())

    case Path.relative_to(expanded, base) do
      "." -> true
      ^expanded -> false
      relative -> not String.starts_with?(relative, "..")
    end
  end
end
