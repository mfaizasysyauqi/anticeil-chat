defmodule AnticeilChatApi.Features.Copilot.Trials do
  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Copilot.Db, as: CopilotDb

  def get_device_trial_record(device_hash) do
    CopilotDb.ensure_copilot_tables()

    db_record =
      case Db.query(
             """
             SELECT device_hash, first_user_id, trial_seconds_used, cooldown_until
             FROM copilot_device_trials WHERE device_hash = $1 LIMIT 1
             """,
             [device_hash]
           ) do
        {:ok, [row | _]} ->
          %{
            deviceHash: row["device_hash"],
            firstUserId: row["first_user_id"],
            trialSecondsUsed: to_int(row["trial_seconds_used"]),
            cooldownUntil: Time.to_js_iso(row["cooldown_until"])
          }

        _ ->
          nil
      end

    db_record || Kv.get("copilot_device_trial_#{device_hash}", nil)
  end

  def save_device_trial_record(record) do
    CopilotDb.ensure_copilot_tables()

    Db.query(
      """
      INSERT INTO copilot_device_trials (device_hash, first_user_id, trial_seconds_used, cooldown_until, updated_at)
      VALUES ($1, $2, $3, $4::timestamptz, NOW())
      ON CONFLICT (device_hash) DO UPDATE SET
        trial_seconds_used = EXCLUDED.trial_seconds_used,
        cooldown_until = EXCLUDED.cooldown_until,
        updated_at = NOW()
      """,
      [
        record.deviceHash,
        record.firstUserId,
        record.trialSecondsUsed,
        to_db_time(record[:cooldownUntil])
      ]
    )

    Kv.set("copilot_device_trial_#{record.deviceHash}", record)
    :ok
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_int(_), do: 0

  defp to_db_time(nil), do: nil
  defp to_db_time(%DateTime{} = value), do: value

  defp to_db_time(value) do
    case DateTime.from_iso8601(to_string(value)) do
      {:ok, dt, _} -> dt
      _ -> nil
    end
  end
end
