defmodule Anticeil.Features.Scheduling.Data.Schedules do
  alias Anticeil.Core.{Db, Ids}
  alias Anticeil.Features.Billing.Plans

  @max_prompt_chars 4000
  @max_title_chars 120

  @select_fields """
  id, user_id, title, prompt, model_id, interval_minutes, status,
  to_char(next_run_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS next_run_at,
  CASE
    WHEN last_run_at IS NULL THEN NULL
    ELSE to_char(last_run_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  END AS last_run_at,
  to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
  to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at
  """

  def max_prompt_chars, do: @max_prompt_chars

  def ensure_tables do
    Db.query("""
    CREATE TABLE IF NOT EXISTS anticeil_atlas_schedules (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      prompt TEXT NOT NULL,
      model_id TEXT NOT NULL DEFAULT '',
      interval_minutes INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      next_run_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      last_run_at TIMESTAMP WITH TIME ZONE,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    )
    """)

    Db.query("""
    CREATE INDEX IF NOT EXISTS anticeil_atlas_schedules_due_idx
    ON anticeil_atlas_schedules (status, next_run_at)
    """)

    Db.query("""
    CREATE TABLE IF NOT EXISTS anticeil_atlas_schedule_runs (
      id TEXT PRIMARY KEY,
      schedule_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      status TEXT NOT NULL,
      output TEXT,
      error TEXT,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    )
    """)

    Db.query("""
    CREATE INDEX IF NOT EXISTS anticeil_atlas_schedule_runs_user_idx
    ON anticeil_atlas_schedule_runs (user_id, created_at DESC)
    """)

    :ok
  end

  def list(user_id) do
    ensure_tables()

    case Db.query(
           "SELECT #{@select_fields} FROM anticeil_atlas_schedules WHERE user_id = $1 ORDER BY created_at DESC",
           [user_id]
         ) do
      {:ok, rows} -> Enum.map(rows, &to_schedule/1)
      {:error, _} -> []
    end
  end

  def usage(user_id) do
    ensure_tables()

    active =
      case Db.query(
             "SELECT COUNT(*)::int AS count FROM anticeil_atlas_schedules WHERE user_id = $1 AND status = 'active'",
             [user_id]
           ) do
        {:ok, [row | _]} -> row["count"] || 0
        _ -> 0
      end

    %{activeCount: active, runsToday: runs_since(user_id, 24)}
  end

  def runs_since(user_id, hours) do
    case Db.query(
           "SELECT COUNT(*)::int AS count FROM anticeil_atlas_schedule_runs WHERE user_id = $1 AND created_at >= NOW() - ($2 * INTERVAL '1 hour')",
           [user_id, hours]
         ) do
      {:ok, [row | _]} -> row["count"] || 0
      _ -> 0
    end
  end

  def create(user_id, attrs) do
    ensure_tables()

    prompt = attrs |> Map.get("prompt", "") |> to_string() |> String.trim()
    title = attrs |> Map.get("title", "") |> to_string() |> String.trim()
    model_id = attrs |> Map.get("modelId", "") |> to_string() |> String.trim()

    interval =
      case to_int(attrs["intervalMinutes"]) do
        nil -> 0
        value -> value
      end

    limits = Plans.get_schedule_limits_for_plan(Plans.get_effective_user_plan(user_id))

    with :ok <- validate_prompt(prompt),
         :ok <- validate_title(title),
         :ok <- validate_interval(interval, limits) do
      active_count =
        case Db.query(
               "SELECT COUNT(*)::int AS count FROM anticeil_atlas_schedules WHERE user_id = $1 AND status = 'active'",
               [user_id]
             ) do
          {:ok, [row | _]} -> row["count"] || 0
          _ -> 0
        end

      if active_count >= limits.maxItems do
        {:error, :limit_reached}
      else
        id = Ids.generate_ap_id()

        case Db.query(
               """
               INSERT INTO anticeil_atlas_schedules
                 (id, user_id, title, prompt, model_id, interval_minutes, next_run_at)
               VALUES ($1, $2, $3, $4, $5, $6, NOW() + ($6::int * INTERVAL '1 minute'))
               RETURNING #{@select_fields}
               """,
               [id, user_id, title, prompt, model_id, interval]
             ) do
          {:ok, [row | _]} -> {:ok, to_schedule(row)}
          {:error, _} -> {:error, :storage_failed}
        end
      end
    end
  end

  def update(user_id, id, attrs) do
    ensure_tables()

    case get(user_id, id) do
      nil ->
        {:error, :not_found}

      schedule ->
        prompt =
          if is_binary(attrs["prompt"]), do: String.trim(attrs["prompt"]), else: schedule.prompt

        title = if is_binary(attrs["title"]), do: String.trim(attrs["title"]), else: schedule.title

        interval =
          case to_int(attrs["intervalMinutes"]) do
            nil -> schedule.intervalMinutes
            value -> value
          end

        status =
          if attrs["status"] in ["active", "paused"], do: attrs["status"], else: schedule.status

        limits = Plans.get_schedule_limits_for_plan(Plans.get_effective_user_plan(user_id))

        with :ok <- validate_prompt(prompt),
             :ok <- validate_title(title),
             :ok <- validate_interval(interval, limits) do
          next_run_sql =
            if status == "active" do
              "next_run_at = NOW() + ($5 * INTERVAL '1 minute')"
            else
              "next_run_at = next_run_at"
            end

          case Db.query(
                 """
                 UPDATE anticeil_atlas_schedules
                 SET title = $3, prompt = $4, interval_minutes = $5, status = $6,
                     updated_at = NOW(), #{next_run_sql}
                 WHERE id = $1 AND user_id = $2
                 RETURNING #{@select_fields}
                 """,
                 [id, user_id, title, prompt, interval, status]
               ) do
            {:ok, [row | _]} -> {:ok, to_schedule(row)}
            _ -> {:error, :not_found}
          end
        end
    end
  end

  def delete(user_id, id) do
    ensure_tables()

    Db.query("DELETE FROM anticeil_atlas_schedule_runs WHERE user_id = $1 AND schedule_id = $2", [
      user_id,
      id
    ])

    case Db.query("DELETE FROM anticeil_atlas_schedules WHERE id = $1 AND user_id = $2", [
           id,
           user_id
         ]) do
      {:ok, _} -> :ok
      {:error, _} -> {:error, :storage_failed}
    end
  end

  def runs(user_id, limit \\ 20) do
    ensure_tables()

    case Db.query(
           """
           SELECT r.id, r.schedule_id, r.status, r.output, r.error,
                  to_char(r.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
                  COALESCE(s.title, '') AS title
           FROM anticeil_atlas_schedule_runs r
           LEFT JOIN anticeil_atlas_schedules s ON s.id = r.schedule_id
           WHERE r.user_id = $1
           ORDER BY r.created_at DESC
           LIMIT $2
           """,
           [user_id, limit]
         ) do
      {:ok, rows} ->
        Enum.map(rows, fn row ->
          %{
            id: row["id"],
            scheduleId: row["schedule_id"],
            title: row["title"],
            status: row["status"],
            output: row["output"],
            error: row["error"],
            createdAt: row["created_at"]
          }
        end)

      _ ->
        []
    end
  end

  def clear_runs(user_id) do
    ensure_tables()

    case Db.query("DELETE FROM anticeil_atlas_schedule_runs WHERE user_id = $1", [user_id]) do
      {:ok, _} -> :ok
      {:error, _} -> {:error, :storage_failed}
    end
  end

  def claim_due(limit) do
    ensure_tables()

    case Db.query(
           """
           WITH due AS (
             SELECT id FROM anticeil_atlas_schedules
             WHERE status = 'active' AND next_run_at <= NOW()
             ORDER BY next_run_at ASC
             LIMIT $1
             FOR UPDATE SKIP LOCKED
           )
           UPDATE anticeil_atlas_schedules s
           SET next_run_at = NOW() + (s.interval_minutes * INTERVAL '1 minute'),
               last_run_at = NOW(),
               updated_at = NOW()
           FROM due
           WHERE s.id = due.id
           RETURNING s.id, s.user_id, s.title, s.prompt, s.model_id, s.interval_minutes
           """,
           [limit]
         ) do
      {:ok, rows} -> rows
      _ -> []
    end
  end

  def record_run(schedule_id, user_id, status, output, error) do
    Db.query(
      """
      INSERT INTO anticeil_atlas_schedule_runs (id, schedule_id, user_id, status, output, error)
      VALUES ($1, $2, $3, $4, $5, $6)
      """,
      [Ids.generate_ap_id(), schedule_id, user_id, status, output, error]
    )
  end

  def pause(schedule_id) do
    Db.query(
      "UPDATE anticeil_atlas_schedules SET status = 'paused', updated_at = NOW() WHERE id = $1",
      [schedule_id]
    )
  end

  defp get(user_id, id) do
    case Db.query(
           "SELECT #{@select_fields} FROM anticeil_atlas_schedules WHERE id = $1 AND user_id = $2 LIMIT 1",
           [id, user_id]
         ) do
      {:ok, [row | _]} -> to_schedule(row)
      _ -> nil
    end
  end

  defp validate_prompt(prompt) do
    cond do
      prompt == "" -> {:error, :invalid, "Perintah jadwal tidak boleh kosong."}
      String.length(prompt) > @max_prompt_chars -> {:error, :invalid, "Perintah jadwal maksimal #{@max_prompt_chars} karakter."}
      true -> :ok
    end
  end

  defp validate_title(title) do
    if String.length(title) > @max_title_chars do
      {:error, :invalid, "Judul jadwal maksimal #{@max_title_chars} karakter."}
    else
      :ok
    end
  end

  defp validate_interval(interval, limits) do
    cond do
      interval <= 0 ->
        {:error, :invalid, "Interval jadwal tidak valid."}

      interval < limits.minIntervalMinutes ->
        {:error, :interval_too_short, limits.minIntervalMinutes}

      true ->
        :ok
    end
  end

  defp to_schedule(row) do
    %{
      id: row["id"],
      title: row["title"] || "",
      prompt: row["prompt"] || "",
      modelId: row["model_id"] || "",
      intervalMinutes: row["interval_minutes"] || 0,
      status: row["status"] || "active",
      nextRunAt: row["next_run_at"],
      lastRunAt: row["last_run_at"],
      createdAt: row["created_at"],
      updatedAt: row["updated_at"]
    }
  end

  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> nil
    end
  end

  defp to_int(_), do: nil
end
