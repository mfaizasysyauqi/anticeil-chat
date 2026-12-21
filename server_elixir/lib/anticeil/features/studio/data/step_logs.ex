defmodule Anticeil.Features.Studio.StepLogs do
  @moduledoc "Log lifecycle step studio (diklaim, handler, retry, selesai)."

  alias Anticeil.Core.{Db, Ids, Time}

  def append(step, message, level \\ "info") do
    Db.query(
      ~s|INSERT INTO studio_step_log (id, run_id, step_run_id, level, message) VALUES ($1, $2, $3, $4, $5)|,
      [Ids.generate_ap_id(), step["run_id"], step["id"], to_string(level), to_string(message)]
    )

    :ok
  end

  def by_step(run_id) do
    case Db.query(
           ~s|SELECT step_run_id, level, message, created FROM studio_step_log WHERE run_id = $1 ORDER BY created ASC LIMIT 1000|,
           [run_id]
         ) do
      {:ok, rows} ->
        rows
        |> Enum.group_by(& &1["step_run_id"])
        |> Map.new(fn {step_run_id, logs} ->
          {step_run_id,
           Enum.map(logs, fn row ->
             %{
               "level" => row["level"],
               "message" => row["message"],
               "created" => Time.to_js_iso(row["created"])
             }
           end)}
        end)

      _ ->
        %{}
    end
  end
end
