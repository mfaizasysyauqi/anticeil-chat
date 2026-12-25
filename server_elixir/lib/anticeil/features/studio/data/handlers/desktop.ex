defmodule Anticeil.Features.Studio.Handlers.Desktop do
  @moduledoc "Step desktop: mengirim perintah ke agent Anticeil Desktop lalu menunggu hasilnya."
  @behaviour Anticeil.Features.Studio.Domain.StepHandler

  @impl true
  def run(step, context) do
    user_id = get_in(context, ["run", "user_id"]) || ""
    params = step["params"] || %{}

    if user_id == "" do
      {:error, :missing_user}
    else
      Anticeil.Realtime.emit_to_user(user_id, "studio_step", %{
        "runId" => step["run_id"],
        "stepId" => step["step_id"],
        "stepRunId" => step["id"],
        "command" => params["command"],
        "params" => params
      })

      {:wait, :desktop_required}
    end
  end
end
