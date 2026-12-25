defmodule Anticeil.Features.Studio.SelectClipsHandlerTest do
  use ExUnit.Case, async: false

  alias Anticeil.Features.Studio.Handlers.{Media, SelectClips}

  setup do
    dir = Path.join(Media.work_dir(), "handler-test-#{System.unique_integer([:positive])}")
    File.mkdir_p!(dir)
    on_exit(fn -> File.rm_rf(dir) end)
    {:ok, dir: dir}
  end

  test "selects clips from the upstream transcript", %{dir: dir} do
    transcript_path = Path.join(dir, "transcript.json")

    File.write!(
      transcript_path,
      Jason.encode!(%{
        "text" => "halo dunia",
        "segments" => [%{"start" => 0, "end" => 10, "text" => "halo dunia"}]
      })
    )

    Application.put_env(:anticeil_chat_api, :studio_clip_selector, fn transcript, opts ->
      send(self(), {:selector, transcript["text"], opts["maxClips"]})
      {:ok, [%{"start" => 1.0, "end" => 9.0, "title" => "Intro", "hook" => "Halo"}]}
    end)

    on_exit(fn -> Application.delete_env(:anticeil_chat_api, :studio_clip_selector) end)

    step = %{
      "step_id" => "select",
      "params" => %{"transcriptFrom" => "transcribe", "maxClips" => 2}
    }

    context = %{
      "run" => %{"id" => "run-1"},
      "upstream" => %{"transcribe" => %{"transcriptPath" => transcript_path}}
    }

    assert {:ok, output} = SelectClips.run(step, context)
    assert output["count"] == 1
    assert hd(output["clips"])["title"] == "Intro"
    assert_received {:selector, "halo dunia", 2}
  end

  test "errors when no transcript is available" do
    assert {:error, :missing_transcript} =
             SelectClips.run(%{"step_id" => "select", "params" => %{}}, %{"upstream" => %{}})
  end
end
