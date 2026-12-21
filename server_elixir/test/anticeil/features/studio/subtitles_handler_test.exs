defmodule Anticeil.Features.Studio.SubtitlesHandlerTest do
  use ExUnit.Case, async: true

  alias Anticeil.Features.Studio.Handlers.Subtitles

  test "formats SRT timestamps" do
    assert Subtitles.format_timestamp(0) == "00:00:00,000"
    assert Subtitles.format_timestamp(61.5) == "00:01:01,500"
    assert Subtitles.format_timestamp(3661.005) == "01:01:01,005"
    assert Subtitles.format_timestamp("2.25") == "00:00:02,250"
  end

  test "renders segments as numbered SRT blocks in segment mode" do
    srt =
      Subtitles.to_srt(
        [
          %{"start" => 0, "end" => 1.5, "text" => " Halo "},
          %{"start" => 2.0, "end" => 3.25, "text" => "Dunia"}
        ],
        %{"maxWords" => 0}
      )

    assert srt ==
             "1\n00:00:00,000 --> 00:00:01,500\nHalo\n\n" <>
               "2\n00:00:02,000 --> 00:00:03,250\nDunia\n\n"
  end

  test "splits long segments into short word cues by default" do
    srt =
      Subtitles.to_srt([
        %{
          "start" => 0,
          "end" => 6,
          "text" => "ini contoh kalimat yang cukup panjang untuk dipecah"
        }
      ])

    cues = String.split(srt, "\n\n", trim: true)
    assert length(cues) > 1

    assert Enum.all?(cues, fn cue ->
             cue |> String.split("\n") |> Enum.at(2) |> String.split(" ") |> length() <= 3
           end)
  end

  test "renders ASS with resolution-aware safe margins" do
    ass =
      Subtitles.to_ass(
        [%{"start" => 0, "end" => 3, "text" => "halo semua dunia"}],
        %{"width" => 1080, "height" => 1920, "position" => "bottom"}
      )

    assert ass =~ "PlayResX: 1080"
    assert ass =~ "PlayResY: 1920"
    assert ass =~ ",2,97,97,422,1"
    assert ass =~ "Dialogue: 0,0:00:00.00,0:00:03.00,Default"
  end

  test "top position uses the top margin" do
    ass =
      Subtitles.to_ass([%{"start" => 0, "end" => 1, "text" => "x"}], %{
        "width" => 1080,
        "height" => 1920,
        "position" => "top"
      })

    assert ass =~ ",8,97,97,230,1"
    refute ass =~ ",2,97,97,422,1"
  end

  test "clamps bottom yPercent above the UI area" do
    ass =
      Subtitles.to_ass([%{"start" => 0, "end" => 1, "text" => "x"}], %{
        "width" => 1080,
        "height" => 1920,
        "yPercent" => 83
      })

    assert ass =~ ",2,97,97,422,1"
  end

  test "maxWords one renders one word per cue" do
    srt =
      Subtitles.to_srt([%{"start" => 0, "end" => 2, "text" => "satu dua"}], %{"maxWords" => 1})

    cues = String.split(srt, "\n\n", trim: true)
    assert length(cues) == 2
  end

  test "custom y percent overrides the preset margin" do
    ass =
      Subtitles.to_ass([%{"start" => 0, "end" => 1, "text" => "x"}], %{
        "width" => 1080,
        "height" => 1920,
        "yPercent" => 50
      })

    assert ass =~ ",2,97,97,960,1"
  end

  test "applies font family, size, weight and italic" do
    ass =
      Subtitles.to_ass([%{"start" => 0, "end" => 1, "text" => "x"}], %{
        "width" => 1080,
        "height" => 1920,
        "fontFamily" => "Georgia",
        "fontScale" => 1.5,
        "fontWeight" => "bold",
        "fontStyle" => "italic"
      })

    assert ass =~ "Style: Default,Georgia,73,"
    assert ass =~ ",1,1,0,0,"
  end

  test "per-time position segments override the alignment" do
    segments = [
      %{"start" => 0, "end" => 5, "text" => "bawah"},
      %{"start" => 5, "end" => 10, "text" => "atas"}
    ]

    ass =
      Subtitles.to_ass(segments, %{
        "width" => 1080,
        "height" => 1920,
        "ySegments" => [
          %{"start" => 0, "end" => 4, "position" => "bottom"},
          %{"start" => 5, "end" => 9, "position" => "top"}
        ]
      })

    lines = ass |> String.split("\n") |> Enum.filter(&String.starts_with?(&1, "Dialogue:"))
    assert Enum.any?(lines, &String.contains?(&1, "{\\an2}"))
    assert Enum.any?(lines, &String.contains?(&1, "{\\an8}"))
  end

  test "highlights the spoken word when enabled" do
    segments = [%{"start" => 0, "end" => 3, "text" => "halo dunia anticeil"}]

    ass = Subtitles.to_ass(segments, %{"width" => 1080, "height" => 1920, "highlight" => true})
    assert ass =~ "{\\k"
    assert ass =~ "&H0000FFFF,&H00FFFFFF"

    plain = Subtitles.to_ass(segments, %{"width" => 1080, "height" => 1920})
    refute plain =~ "{\\k"
  end
end
