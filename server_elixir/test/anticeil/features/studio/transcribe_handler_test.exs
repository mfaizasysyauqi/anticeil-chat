defmodule Anticeil.Features.Studio.TranscribeHandlerTest do
  use ExUnit.Case, async: false

  alias Anticeil.Features.Studio.Handlers.{Media, Transcribe}
  alias Anticeil.Features.Studio.StepExecutor

  setup do
    dir = Path.join(Media.work_dir(), "handler-test-#{System.unique_integer([:positive])}")
    File.mkdir_p!(dir)
    on_exit(fn -> File.rm_rf(dir) end)
    {:ok, dir: dir}
  end

  test "transcribes audio and persists the transcript", %{dir: dir} do
    audio = Path.join(dir, "audio.wav")
    File.write!(audio, "fake-audio")

    Application.put_env(:anticeil_chat_api, :studio_stt_client, fn path, opts ->
      send(self(), {:stt, path, opts})

      {:ok,
       %{
         "text" => "halo dunia",
         "segments" => [%{"start" => 0.0, "end" => 1.5, "text" => "halo dunia"}],
         "language" => "id"
       }}
    end)

    on_exit(fn -> Application.delete_env(:anticeil_chat_api, :studio_stt_client) end)

    step = %{"step_id" => "transcribe", "params" => %{"language" => "id"}}

    context = %{
      "run" => %{"id" => "run-1"},
      "input" => %{"audioPath" => audio},
      "upstream" => %{}
    }

    assert {:ok, output} = Transcribe.run(step, context)
    assert output["text"] == "halo dunia"
    assert output["language"] == "id"
    assert File.exists?(output["transcriptPath"])
    assert_received {:stt, ^audio, %{"language" => "id"}}
  end

  test "errors when audio input is missing" do
    assert {:error, :missing_audio_input} =
             Transcribe.run(%{"step_id" => "t", "params" => %{}}, %{
               "input" => %{},
               "upstream" => %{}
             })
  end

  test "dispatches connector:transcribe to the transcribe handler" do
    assert StepExecutor.handler_for(%{
             "kind" => "connector",
             "params" => %{"action" => "transcribe"}
           }) == Transcribe
  end
end
