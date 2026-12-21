defmodule Anticeil.Features.Studio.Handlers.MediaTest do
  use ExUnit.Case, async: false

  alias Anticeil.Features.Studio.Handlers.Media

  @moduletag timeout: 120_000

  setup do
    dir = Media.ensure_work_dir()
    run_dir = Path.join(dir, "test-#{System.unique_integer([:positive])}")
    File.mkdir_p!(run_dir)
    on_exit(fn -> File.rm_rf(run_dir) end)
    {:ok, run_dir: run_dir}
  end

  test "extract_audio, cut_clip, burn_subtitles end to end", %{run_dir: run_dir} do
    video = Path.join(run_dir, "sample.mp4")
    generate_sample_video(video)

    assert {:ok, duration} = Media.probe_duration(video)
    assert duration > 5.5 and duration < 7

    audio = Path.join(run_dir, "audio.m4a")
    assert {:ok, %{"audioPath" => ^audio}} = Media.extract_audio(video, audio)
    assert File.exists?(audio)
    assert {:ok, audio_duration} = Media.probe_duration(audio)
    assert audio_duration > 5.5

    clip = Path.join(run_dir, "clip.mp4")
    assert {:ok, %{"clipPath" => ^clip}} = Media.cut_clip(video, 1.0, 2.0, clip)
    assert File.exists?(clip)
    assert {:ok, clip_duration} = Media.probe_duration(clip)
    assert clip_duration > 1.5 and clip_duration < 2.6
    assert {:ok, {320, 240}} = Media.probe_dimensions(clip)

    vertical = Path.join(run_dir, "clip-vertical.mp4")

    assert {:ok, %{"aspect" => "9:16"}} =
             Media.cut_clip(video, 1.0, 1.0, vertical, %{"aspect" => "9:16"})

    assert {:ok, {1080, 1920}} = Media.probe_dimensions(vertical)

    zoomed = Path.join(run_dir, "clip-zoomed.mp4")

    assert {:ok, %{"cameraMotion" => "zoom_in"}} =
             Media.cut_clip(video, 1.0, 1.0, zoomed, %{
               "aspect" => "9:16",
               "cameraMotion" => "zoom_in"
             })

    assert {:ok, {1080, 1920}} = Media.probe_dimensions(zoomed)

    subtitle = Path.join(run_dir, "clip.srt")
    File.write!(subtitle, "1\n00:00:00,000 --> 00:00:01,500\nHalo Anticeil\n")

    subtitled = Path.join(run_dir, "clip-sub.mp4")
    assert {:ok, %{"videoPath" => ^subtitled}} = Media.burn_subtitles(clip, subtitle, subtitled)
    assert File.exists?(subtitled)
    assert File.stat!(subtitled).size > 0
  end

  test "rejects paths outside the studio work dir", %{run_dir: run_dir} do
    video = Path.join(run_dir, "sample.mp4")
    generate_sample_video(video)

    assert {:error, :path_outside_work_dir} =
             Media.extract_audio(video, Path.join(System.tmp_dir!(), "escape.wav"))
  end

  test "rejects missing input files", %{run_dir: run_dir} do
    assert {:error, :input_not_found} =
             Media.extract_audio(Path.join(run_dir, "missing.mp4"), Path.join(run_dir, "out.wav"))
  end

  test "builds subtitle force styles for position and style", _context do
    assert Media.subtitle_force_style(%{"position" => "bottom"}) =~ "Alignment=2"
    assert Media.subtitle_force_style(%{"position" => "center"}) =~ "Alignment=5"
    assert Media.subtitle_force_style(%{"position" => "top"}) =~ "Alignment=8"
    assert Media.subtitle_force_style(%{"style" => "bold"}) =~ "Bold=1"
    assert Media.subtitle_force_style(%{"style" => "pop"}) =~ "FontSize=24"
    assert Media.subtitle_force_style(%{"style" => "box"}) =~ "BorderStyle=3"
    assert Media.subtitle_force_style(%{"style" => "neon"}) =~ "OutlineColour=&H00FFFF00"
    assert Media.subtitle_force_style(%{}) =~ "Alignment=2"
  end

  test "rejects unsupported actions", _context do
    assert {:error, {:unsupported_action, "hack"}} = Media.run_action("hack", %{})
  end

  test "stores an uploaded video inside the work dir", %{run_dir: run_dir} do
    source = Path.join(run_dir, "upload-source.mp4")
    generate_sample_video(source)
    upload = %Plug.Upload{path: source, filename: "my video.MP4"}

    assert {:ok, %{"path" => stored, "filename" => "my video.MP4"}} =
             Media.store_upload(upload, "user-1")

    on_exit(fn -> File.rm(stored) end)
    assert File.exists?(stored)
    assert String.starts_with?(Path.expand(stored), Path.expand(Media.work_dir()))
    assert Path.extname(stored) == ".mp4"
  end

  test "rejects unsupported upload types", _context do
    assert {:error, {:unsupported_file_type, ".exe"}} =
             Media.store_upload(
               %Plug.Upload{path: __ENV__.file, filename: "malware.exe"},
               "user-1"
             )
  end

  test "resolves artifact files from step output", %{run_dir: run_dir} do
    clip = Path.join(run_dir, "clip.mp4")
    File.write!(clip, "bytes")

    assert {:ok, ^clip, "video/mp4"} = Media.artifact_file(%{"clipPath" => clip}, "clipPath")
    assert {:ok, ^clip, "video/mp4"} = Media.artifact_file(%{"clipPath" => clip}, nil)

    assert {:error, :artifact_not_found} = Media.artifact_file(%{"clipPath" => clip}, "other")

    assert {:error, :path_outside_work_dir} =
             Media.artifact_file(
               %{"clipPath" => Path.join(System.tmp_dir!(), "outside.mp4")},
               "clipPath"
             )

    assert {:error, :artifact_not_found} = Media.artifact_file(nil, "clipPath")
  end

  test "resolves nested artifact paths", %{run_dir: run_dir} do
    first = Path.join(run_dir, "clip-1.mp4")
    second = Path.join(run_dir, "clip-2.mp4")
    File.write!(first, "one")
    File.write!(second, "two")

    output = %{"clips" => [%{"clipPath" => first}, %{"clipPath" => second}]}

    assert {:ok, ^first, "video/mp4"} = Media.artifact_file(output, "clips[0].clipPath")
    assert {:ok, ^second, "video/mp4"} = Media.artifact_file(output, "clips[1].clipPath")
    assert {:error, :artifact_not_found} = Media.artifact_file(output, "clips[2].clipPath")
    assert {:error, :artifact_not_found} = Media.artifact_file(output, "clips[0].missing")
  end

  defp generate_sample_video(path) do
    args = [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc=duration=6:size=320x240:rate=10",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=6",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-shortest",
      path
    ]

    case System.cmd("ffmpeg", args, stderr_to_stdout: true) do
      {_output, 0} -> :ok
      {output, code} -> flunk("ffmpeg failed (#{code}): #{String.slice(output, -800, 800)}")
    end
  end
end
