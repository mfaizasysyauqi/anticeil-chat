defmodule Anticeil.Features.Studio.Handlers.Subtitles do
  @moduledoc "Step render: menulis file SRT dari transcript JSON (per kata atau per segmen)."
  @behaviour Anticeil.Features.Studio.Domain.StepHandler

  alias Anticeil.Features.Studio.Handlers.{Media, StepContext}

  @default_max_words 3
  @default_max_chars 18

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
         {:ok, transcript} <- Jason.decode(content),
         segments when is_list(segments) and segments != [] <- transcript["segments"] do
      run_id = to_string(get_in(context, ["run", "id"]) || "run")
      output = Path.join([Media.work_dir(), run_id, "#{step["step_id"]}.srt"])
      File.mkdir_p!(Path.dirname(output))

      max_words =
        params["maxWords"] || StepContext.input_value(context, "subtitleMaxWords") ||
          @default_max_words

      File.write!(output, to_srt(segments, %{"maxWords" => max_words}))

      {:ok, %{"subtitlePath" => output}}
    else
      _ -> {:error, :missing_transcript_segments}
    end
  end

  def to_srt(segments, opts \\ %{}) when is_list(segments) do
    max_words = normalize_max_words(opts["maxWords"])
    max_chars = opts["maxChars"] || @default_max_chars

    segments
    |> cues(max_words, max_chars)
    |> Enum.with_index(1)
    |> Enum.map_join("", fn {cue, index} ->
      "#{index}\n#{format_timestamp(cue["start"])} --> #{format_timestamp(cue["end"])}\n" <>
        "#{cue["text"]}\n\n"
    end)
  end

  def format_timestamp(seconds) do
    total_ms = seconds |> to_float() |> Kernel.*(1000) |> round() |> max(0)

    hours = div(total_ms, 3_600_000)
    minutes = div(rem(total_ms, 3_600_000), 60_000)
    secs = div(rem(total_ms, 60_000), 1000)
    millis = rem(total_ms, 1000)

    "#{pad(hours)}:#{pad(minutes)}:#{pad(secs)},#{pad(millis, 3)}"
  end

  def to_ass(segments, opts \\ %{}) when is_list(segments) do
    width = to_int(opts["width"], 1080)
    height = to_int(opts["height"], 1920)
    max_words = normalize_max_words(opts["maxWords"])
    highlight = opts["highlight"] == true
    {alignment, margin_v, margin_lr} = layout_for(opts, width, height)

    props = Anticeil.Features.Studio.Handlers.Media.subtitle_style_properties(opts["style"])
    font_family = normalize_font_family(opts["fontFamily"] || props["FontName"])
    size_multiplier = font_scale_multiplier(opts["fontScale"])
    font_scale = preset_font_scale(props["FontSize"])
    bold = resolve_bold(opts["fontWeight"], if(props["Bold"] == "1", do: 1, else: 0))
    italic = if to_string(opts["fontStyle"] || "") == "italic", do: 1, else: 0
    outline = props["Outline"] || "1"
    shadow = props["Shadow"] || "1"
    border_style = props["BorderStyle"] || "1"
    outline_colour = props["OutlineColour"] || "&H00000000"
    back_colour = props["BackColour"] || "&H80000000"

    {primary, secondary} =
      if highlight do
        {"&H0000FFFF", "&H00FFFFFF"}
      else
        {props["PrimaryColour"] || "&H00FFFFFF", "&H000000FF"}
      end

    font_size = round(min(width, height) * font_scale * size_multiplier)
    cues = cues(segments, max_words, opts["maxChars"] || @default_max_chars)

    header = """
    [Script Info]
    ScriptType: v4.00+
    PlayResX: #{width}
    PlayResY: #{height}
    WrapStyle: 0
    ScaledBorderAndShadow: yes

    [V4+ Styles]
    Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
    Style: Default,#{font_family},#{font_size},#{primary},#{secondary},#{outline_colour},#{back_colour},#{bold},#{italic},0,0,100,100,0,0,#{border_style},#{outline},#{shadow},#{alignment},#{margin_lr},#{margin_lr},#{margin_v},1

    [Events]
    Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
    """

    events =
      Enum.map_join(cues, fn cue ->
        override =
          alignment_for_time(
            (to_float(cue["start"]) + to_float(cue["end"])) / 2 + offset_seconds(opts),
            opts["ySegments"]
          )

        effective_alignment =
          if override, do: override + align_offset(opts), else: alignment

        prefix = if override, do: "{\\an#{effective_alignment}}", else: ""

        animation =
          animation_prefix(opts, effective_alignment, margin_v, margin_lr, width, height)

        "Dialogue: 0,#{ass_time(cue["start"])},#{ass_time(cue["end"])},Default,,0,0,0,,#{prefix}#{animation}#{ass_text(cue["text"], cue["words"], highlight)}\n"
      end)

    header <> events
  end

  defp layout_for(opts, width, height) do
    {alignment, margin_v, margin_lr} =
      case opts["yPercent"] do
        value when is_number(value) ->
          percent = value |> max(0) |> min(95)
          {2, round(height * (1 - percent / 100)), round(width * 0.09)}

        _ ->
          layout(opts["position"], width, height)
      end

    {alignment + align_offset(opts), margin_v, margin_lr}
  end

  defp align_offset(opts) do
    case to_string(opts["align"] || "center") do
      "left" -> -1
      "right" -> 1
      _ -> 0
    end
  end

  defp animation_prefix(opts, alignment, margin_v, margin_lr, width, height) do
    case to_string(opts["animation"] || "none") do
      "fade" ->
        "{\\fad(220,180)}"

      "pop" ->
        "{\\fscx60\\fscy60\\t(0,200,\\fscx100\\fscy100)}"

      "slide" ->
        {x, y} = anchor(alignment, margin_v, margin_lr, width, height)
        "{\\move(#{x},#{y + 60},#{x},#{y},0,260)}"

      _ ->
        ""
    end
  end

  defp anchor(alignment, margin_v, margin_lr, width, height) do
    x =
      case rem(alignment - 1, 3) do
        0 -> margin_lr
        1 -> div(width, 2)
        _ -> width - margin_lr
      end

    y =
      cond do
        alignment >= 7 -> margin_v
        alignment >= 4 -> div(height, 2)
        true -> height - margin_v
      end

    {x, y}
  end

  defp normalize_font_family(value) do
    family = to_string(value || "") |> String.trim()

    if Regex.match?(~r/^[A-Za-z0-9 ]{1,40}$/, family), do: family, else: "Inter"
  end

  defp font_scale_multiplier(value) do
    scale = to_float(value)

    if scale <= 0 do
      1
    else
      scale |> max(0.5) |> min(2)
    end
  end

  defp resolve_bold("bold", _default), do: 1
  defp resolve_bold("normal", _default), do: 0
  defp resolve_bold(_value, default), do: default

  defp offset_seconds(opts), do: to_float(opts["offsetSeconds"] || 0)

  defp alignment_for_time(_time, nil), do: nil

  defp alignment_for_time(time, segments) when is_list(segments) do
    Enum.find_value(segments, fn segment ->
      start_seconds = to_float(segment["start"])
      end_seconds = to_float(segment["end"])

      if time >= start_seconds and time <= end_seconds do
        position_alignment(segment["position"])
      end
    end)
  end

  defp alignment_for_time(_time, _segments), do: nil

  defp position_alignment(position) do
    case to_string(position || "") do
      "top" -> 8
      "center" -> 5
      "bottom" -> 2
      _ -> nil
    end
  end

  defp layout(position, width, height) do
    vertical = height > width
    side = round(width * 0.09)

    case to_string(position || "bottom") do
      "top" -> {8, round(height * if(vertical, do: 0.12, else: 0.08)), side}
      "center" -> {5, 0, side}
      _bottom -> {2, round(height * if(vertical, do: 0.17, else: 0.08)), side}
    end
  end

  defp preset_font_scale(font_size) do
    font_size |> to_int(20) |> max(8) |> Kernel./(400)
  end

  defp ass_time(seconds) do
    total_cs = seconds |> to_float() |> Kernel.*(100) |> round() |> max(0)
    centis = rem(total_cs, 100)
    total_seconds = div(total_cs, 100)
    secs = rem(total_seconds, 60)
    minutes = div(rem(total_seconds, 3600), 60)
    hours = div(total_seconds, 3600)

    "#{hours}:#{pad(minutes)}:#{pad(secs)}.#{pad(centis)}"
  end

  defp ass_text(_text, words, true) when is_list(words) and words != [] do
    words
    |> Enum.map(fn word ->
      duration_cs = round(max(word["end"] - word["start"], 0) * 100)
      "{\\k#{duration_cs}}#{escape_text(word["word"])} "
    end)
    |> Enum.join()
    |> String.trim_trailing()
  end

  defp ass_text(text, _words, _highlight), do: escape_text(text)

  defp escape_text(text) do
    text
    |> to_string()
    |> String.replace("\r", "")
    |> String.replace("\n", "\\N")
  end

  defp normalize_max_words(value) when is_integer(value), do: max(value, 0)

  defp normalize_max_words(value) when is_binary(value) do
    case Integer.parse(value) do
      {number, _} -> max(number, 0)
      :error -> @default_max_words
    end
  end

  defp normalize_max_words(_value), do: @default_max_words

  defp cues(segments, 0, _max_chars) do
    segments
    |> Enum.map(fn segment ->
      %{
        "start" => segment["start"],
        "end" => segment["end"],
        "text" => String.trim(to_string(segment["text"] || ""))
      }
    end)
    |> Enum.reject(&(&1["text"] == ""))
  end

  defp cues(segments, max_words, max_chars) do
    Enum.flat_map(segments, &segment_cues(&1, max_words, max_chars))
  end

  defp segment_cues(segment, max_words, max_chars) do
    words = segment |> Map.get("text", "") |> to_string() |> String.split(~r/\s+/, trim: true)
    start_seconds = to_float(segment["start"])
    duration = max(to_float(segment["end"]) - start_seconds, 0)
    total_chars = words |> Enum.map(&String.length/1) |> Enum.sum() |> max(1)

    timed =
      words
      |> Enum.map_reduce(start_seconds, fn word, cursor ->
        word_duration = duration * String.length(word) / total_chars
        entry = %{"word" => word, "start" => cursor, "end" => cursor + word_duration}
        {entry, cursor + word_duration}
      end)
      |> elem(0)

    timed
    |> Enum.chunk_while(
      [],
      fn word, acc ->
        candidate = acc ++ [word]

        if acc == [] or
             (length(candidate) <= max_words and text_chars(candidate) <= max_chars) do
          {:cont, candidate}
        else
          {:cont, [word], acc}
        end
      end,
      fn acc -> {:cont, acc, []} end
    )
    |> Enum.map(fn group ->
      %{
        "start" => hd(group)["start"],
        "end" => List.last(group)["end"],
        "text" => Enum.map_join(group, " ", & &1["word"]),
        "words" => group
      }
    end)
  end

  defp text_chars(words), do: words |> Enum.map_join(" ", & &1["word"]) |> String.length()

  defp to_int(value, _default) when is_integer(value), do: value

  defp to_int(value, default) when is_binary(value) do
    case Integer.parse(value) do
      {number, _} -> number
      :error -> default
    end
  end

  defp to_int(_value, default), do: default

  defp pad(value, width \\ 2), do: value |> Integer.to_string() |> String.pad_leading(width, "0")

  defp to_float(value) when is_number(value), do: value / 1

  defp to_float(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 0
    end
  end

  defp to_float(_value), do: 0
end
