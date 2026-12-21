defmodule Anticeil.Features.Studio.ClipStudioPipelineTest do
  use Anticeil.DbCase, async: false

  @moduletag :db
  @moduletag timeout: 180_000

  alias Anticeil.Features.Studio.Templates.ClipStudio
  alias Anticeil.Features.Studio.Handlers.Media
  alias Anticeil.Features.Studio.{Runner, Tables}

  setup do
    Tables.ensure_studio_tables()

    Anticeil.Repo.query!(
      ~s|TRUNCATE studio_template, studio_template_version, studio_run, studio_step_run, studio_artifact, studio_step_log CASCADE|
    )

    Application.put_env(:anticeil_chat_api, :studio_stt_client, fn _path, _opts ->
      {:ok,
       %{
         "text" => "halo dunia ini video uji",
         "segments" => [
           %{"start" => 0.0, "end" => 2.0, "text" => "halo dunia"},
           %{"start" => 2.0, "end" => 4.0, "text" => "ini video uji"}
         ],
         "language" => "id"
       }}
    end)

    Application.put_env(:anticeil_chat_api, :studio_clip_selector, fn _transcript, _opts ->
      {:ok,
       [
         %{"start" => 1.0, "end" => 3.0, "title" => "Intro", "hook" => "Halo"},
         %{"start" => 3.0, "end" => 5.0, "title" => "Penutup", "hook" => "Uji"}
       ]}
    end)

    on_exit(fn ->
      Application.delete_env(:anticeil_chat_api, :studio_stt_client)
      Application.delete_env(:anticeil_chat_api, :studio_clip_selector)
    end)

    :ok
  end

  test "runs the builtin Clip Studio template end to end" do
    session = sign_up("clip-pipeline@example.com")
    token = session["token"]
    user_id = session["id"]

    dir = Path.join([Media.work_dir(), "pipeline-test-#{System.unique_integer([:positive])}"])
    File.mkdir_p!(dir)
    on_exit(fn -> File.rm_rf(dir) end)

    video = Path.join(dir, "sample.mp4")
    generate_sample_video(video)

    {:ok, template} =
      Runner.create_template(%{
        owner_id: user_id,
        name: ClipStudio.name(),
        definition: ClipStudio.definition()
      })

    {:ok, run} =
      Runner.create_run(%{
        template_id: template["id"],
        user_id: user_id,
        input: %{"videoPath" => video}
      })

    on_exit(fn -> File.rm_rf(Path.join(Media.work_dir(), run["id"])) end)

    result =
      Enum.reduce_while(1..10, nil, fn _, _acc ->
        case Runner.execute_next_step() do
          :idle -> {:halt, :idle}
          {:ok, :waiting} -> {:halt, :waiting}
          {:ok, :succeeded} -> {:cont, :succeeded}
          {:error, reason} -> {:halt, {:error, reason}}
        end
      end)

    assert result == :idle

    run_state = Runner.get_run(run["id"])
    assert run_state["status"] == "succeeded"

    steps = Map.new(run_state["steps"], &{&1["step_id"], &1})

    for step_id <- ~w(extract transcribe select subtitles cut) do
      assert steps[step_id]["status"] == "succeeded", "step #{step_id} tidak succeeded"
    end

    assert length(steps["select"]["output"]["clips"]) == 2

    clips = steps["cut"]["output"]["clips"]
    assert length(clips) == 2

    for clip <- clips do
      assert File.exists?(clip["clipPath"])
      assert File.exists?(clip["subtitlePath"])
    end

    audio_path = steps["extract"]["output"]["audioPath"]

    artifact =
      request(
        :get,
        "/v1/studio/runs/#{run["id"]}/steps/extract/artifact?key=audioPath",
        nil,
        token
      )

    assert artifact.status == 200
    assert byte_size(artifact.resp_body) > 44
    assert File.exists?(audio_path)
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
