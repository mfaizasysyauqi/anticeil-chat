defmodule Anticeil.Features.Studio.DesktopHandlerTest do
  use ExUnit.Case, async: false

  alias Anticeil.Features.Studio.Handlers.Desktop

  test "dispatches the step to the user's desktop agent and waits" do
    Phoenix.PubSub.subscribe(Anticeil.PubSub, "realtime:room:user:user-1")

    step = %{
      "id" => "step-run-1",
      "run_id" => "run-1",
      "step_id" => "desk",
      "params" => %{"command" => "blender.render"}
    }

    context = %{"run" => %{"user_id" => "user-1"}}

    assert {:wait, :desktop_required} = Desktop.run(step, context)

    assert_receive {:realtime_event, "studio_step", payload}
    assert payload["command"] == "blender.render"
    assert payload["stepRunId"] == "step-run-1"
    assert payload["runId"] == "run-1"
  end

  test "errors when the run has no user" do
    step = %{"id" => "s", "run_id" => "r", "step_id" => "desk", "params" => %{}}
    assert {:error, :missing_user} = Desktop.run(step, %{"run" => %{}})
  end
end
