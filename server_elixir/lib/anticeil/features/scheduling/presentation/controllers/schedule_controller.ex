defmodule Anticeil.Features.Scheduling.Presentation.Controllers.ScheduleController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Billing.Plans
  alias Anticeil.Features.Scheduling.Data.Schedules

  def index(conn, _params) do
    with_user(conn, fn user_id, conn -> json(conn, payload(user_id)) end)
  end

  def create(conn, body) do
    with_user(conn, fn user_id, conn ->
      case Schedules.create(user_id, body) do
        {:ok, schedule} ->
          conn |> put_status(201) |> json(payload(user_id) |> Map.put(:schedule, schedule))

        {:error, :invalid, message} ->
          conn |> put_status(400) |> json(%{error: "INVALID_SCHEDULE", message: message})

        {:error, :interval_too_short, min_interval} ->
          conn
          |> put_status(409)
          |> json(%{
            error: "INTERVAL_TOO_SHORT",
            message:
              "Interval minimum untuk paket Anda adalah #{min_interval} menit.",
            minIntervalMinutes: min_interval
          })

        {:error, :limit_reached} ->
          conn |> put_status(409) |> json(limit_payload(user_id))

        {:error, :storage_failed} ->
          conn |> put_status(503) |> json(%{error: "SCHEDULE_STORAGE_FAILED"})
      end
    end)
  end

  def update(conn, params) do
    with_user(conn, fn user_id, conn ->
      case Schedules.update(user_id, params["id"], params) do
        {:ok, schedule} ->
          conn |> json(payload(user_id) |> Map.put(:schedule, schedule))

        {:error, :not_found} ->
          conn |> put_status(404) |> json(%{error: "SCHEDULE_NOT_FOUND"})

        {:error, :invalid, message} ->
          conn |> put_status(400) |> json(%{error: "INVALID_SCHEDULE", message: message})

        {:error, :interval_too_short, min_interval} ->
          conn
          |> put_status(409)
          |> json(%{
            error: "INTERVAL_TOO_SHORT",
            message: "Interval minimum untuk paket Anda adalah #{min_interval} menit.",
            minIntervalMinutes: min_interval
          })
      end
    end)
  end

  def delete(conn, params) do
    with_user(conn, fn user_id, conn ->
      case Schedules.delete(user_id, params["id"]) do
        :ok -> json(conn, payload(user_id))
        {:error, :storage_failed} -> conn |> put_status(503) |> json(%{error: "SCHEDULE_STORAGE_FAILED"})
      end
    end)
  end

  def clear_runs(conn, _params) do
    with_user(conn, fn user_id, conn ->
      case Schedules.clear_runs(user_id) do
        :ok -> json(conn, payload(user_id))
        {:error, :storage_failed} -> conn |> put_status(503) |> json(%{error: "SCHEDULE_STORAGE_FAILED"})
      end
    end)
  end

  defp payload(user_id) do
    usage = Schedules.usage(user_id)
    plan = Plans.get_effective_user_plan(user_id)
    limits = Plans.get_schedule_limits_for_plan(plan)
    meta = Plans.get_subscription_plan_meta(plan)

    %{
      schedules: Schedules.list(user_id),
      runs: Schedules.runs(user_id),
      usage: %{
        activeCount: usage.activeCount,
        maxItems: limits.maxItems,
        runsToday: usage.runsToday,
        maxRunsPerDay: limits.maxRunsPerDay,
        minIntervalMinutes: limits.minIntervalMinutes
      },
      planId: meta.planId,
      planName: meta.planName,
      maxPromptChars: Schedules.max_prompt_chars(),
      canCreate: usage.activeCount < limits.maxItems
    }
  end

  defp limit_payload(user_id) do
    payload = payload(user_id)

    %{
      error: "SCHEDULE_LIMIT_REACHED",
      message: "Batas jadwal aktif paket Anda tercapai. Hapus jadwal lain atau upgrade paket.",
      usage: payload.usage,
      planId: payload.planId,
      planName: payload.planName
    }
  end

  defp with_user(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end
end
