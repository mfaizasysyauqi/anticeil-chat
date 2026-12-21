defmodule Anticeil.Features.Studio.CutSelectedClipsTest do
  use ExUnit.Case, async: false

  alias Anticeil.Features.Studio.Handlers.{CutSelectedClips, Media}

  @moduletag timeout: 120_000

  setup do
    dir = Path.join(Media.work_dir(), "cut-test-#{System.unique_integer([:positive])}")
    File.mkdir_p!(dir)
    on_exit(fn -> File.rm_rf(dir) end)
    {:ok, dir: dir}
  end

  test "cuts every selected clip into its own file", %{dir: dir} do
    video = Path.join(dir, "sample.mp4")
    generate_sample_video(video)

    step = %{"step_id" => "cut", "params" => %{"clipsFrom" => "select"}}

    context = %{
      "run" => %{"id" => "run-cut-test"},
      "input" => %{"videoPath" => video},
      "upstream" => %{
        "select" => %{
          "clips" => [
            %{"start" => 1.0, "end" => 2.0, "title" => "Intro"},
            %{"start" => 3.0, "end" => 5.0, "title" => "Penutup"}
          ]
        }
      }
    }

    assert {:ok, output} = CutSelectedClips.run(step, context)
    assert output["count"] == 2

    [first, second] = output["clips"]
    assert first["title"] == "Intro"
    assert File.exists?(first["clipPath"])
    assert {:ok, first_duration} = Media.probe_duration(first["clipPath"])
    assert first_duration > 0.6 and first_duration < 1.5

    assert File.exists?(second["clipPath"])
    assert {:ok, second_duration} = Media.probe_duration(second["clipPath"])
    assert second_duration > 1.5 and second_duration < 2.6
  end

  test "burns shifted subtitles onto each clip", %{dir: dir} do
    video = Path.join(dir, "sample.mp4")
    generate_sample_video(video)

    step = %{
      "step_id" => "cut-with-subs",
      "params" => %{"clipsFrom" => "select", "transcriptFrom" => "transcribe"}
    }

    context = %{
      "run" => %{"id" => "run-cut-subs"},
      "input" => %{"videoPath" => video},
      "upstream" => %{
        "select" => %{
          "clips" => [
            %{
              "start" => 1.0,
              "end" => 3.0,
              "title" => "Intro",
              "viralityScore" => 87,
              "reason" => "Hook kuat di awal"
            }
          ]
        },
        "transcribe" => %{
          "segments" => [
            %{"start" => 0.2, "end" => 0.9, "text" => "sebelum klip"},
            %{"start" => 1.5, "end" => 2.5, "text" => "di dalam klip"},
            %{"start" => 3.5, "end" => 4.0, "text" => "setelah klip"}
          ]
        }
      }
    }

    assert {:ok, output} = CutSelectedClips.run(step, context)
    [clip] = output["clips"]

    assert is_binary(clip["subtitlePath"])
    assert File.exists?(clip["subtitlePath"])
    assert clip["clipPath"] != clip["rawClipPath"]
    assert clip["viralityScore"] == 87
    assert clip["reason"] == "Hook kuat di awal"
    assert File.exists?(clip["clipPath"])

    srt = File.read!(clip["subtitlePath"])
    refute srt =~ "sebelum klip"
    refute srt =~ "setelah klip"
    assert srt =~ "di dalam klip"
  end

  test "can skip subtitle burning", %{dir: dir} do
    video = Path.join(dir, "sample.mp4")
    generate_sample_video(video)

    step = %{
      "step_id" => "cut-nosubs",
      "params" => %{
        "clipsFrom" => "select",
        "transcriptFrom" => "transcribe",
        "subtitles" => false
      }
    }

    context = %{
      "run" => %{"id" => "run-cut-nosubs"},
      "input" => %{"videoPath" => video},
      "upstream" => %{
        "select" => %{"clips" => [%{"start" => 1.0, "end" => 2.0}]},
        "transcribe" => %{
          "segments" => [%{"start" => 1.2, "end" => 1.8, "text" => "halo"}]
        }
      }
    }

    assert {:ok, output} = CutSelectedClips.run(step, context)
    [clip] = output["clips"]
    assert clip["subtitlePath"] == nil
    assert clip["clipPath"] == clip["rawClipPath"]
  end

  test "requires a video and clips", %{dir: dir} do
    assert {:error, :missing_video_input} =
             CutSelectedClips.run(%{"step_id" => "cut", "params" => %{}}, %{
               "run" => %{"id" => "r"},
               "upstream" => %{"select" => %{"clips" => [%{"start" => 0, "end" => 1}]}}
             })

    video = Path.join(dir, "sample.mp4")
    generate_sample_video(video)

    assert {:error, :missing_clips} =
             CutSelectedClips.run(%{"step_id" => "cut", "params" => %{}}, %{
               "run" => %{"id" => "r"},
               "input" => %{"videoPath" => video},
               "upstream" => %{}
             })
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
