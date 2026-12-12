defmodule AnticeilChatApi.Features.Media.Retention.State do
  alias AnticeilChatApi.Core.{Db, Time}
  alias AnticeilChatApi.Features.Community.Boost.Ledger
  alias AnticeilChatApi.Features.Media.Constants

  @table_key {__MODULE__, :table_ready}

  @schema """
  CREATE TABLE IF NOT EXISTS anticeil_media_objects (
    s3_key VARCHAR(512) PRIMARY KEY,
    scope VARCHAR(32) NOT NULL DEFAULT 'personal',
    owner_id VARCHAR(128),
    colony_id VARCHAR(128),
    channel_id VARCHAR(128),
    message_id VARCHAR(128),
    mime_type VARCHAR(128),
    size_bytes BIGINT DEFAULT 0,
    remaining_ttl_seconds BIGINT NOT NULL DEFAULT 7776000,
    is_paused BOOLEAN NOT NULL DEFAULT FALSE,
    last_ticked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    expired_at TIMESTAMP WITH TIME ZONE,
    deleted_at TIMESTAMP WITH TIME ZONE
  );
  CREATE INDEX IF NOT EXISTS idx_media_objects_active
    ON anticeil_media_objects (deleted_at, last_ticked_at)
    WHERE deleted_at IS NULL;
  CREATE INDEX IF NOT EXISTS idx_media_objects_owner
    ON anticeil_media_objects (scope, owner_id, colony_id)
  """

  def ensure_media_retention_table do
    if :persistent_term.get(@table_key, false) do
      :ok
    else
      case Db.exec_script(@schema) do
        {:ok, _} ->
          :persistent_term.put(@table_key, true)
          :ok

        error ->
          error
      end
    end
  end

  def get_active_pause_maps(now \\ DateTime.utc_now(), options \\ []) do
    now = to_datetime(now)

    unless Keyword.get(options, :skip_boost_sync, false) do
      try do
        Ledger.sync_expired_colony_boosts(now: now)
      rescue
        _ -> :ok
      end
    end

    active_personal_users =
      case Db.query("SELECT user_id, plan_id, status, renews_at FROM anticeil_user_subscriptions") do
        {:ok, rows} ->
          Enum.reduce(rows, MapSet.new(), fn row, acc ->
            plan = row["plan_id"] |> to_string() |> String.downcase() |> String.trim()
            status = row["status"] |> to_string() |> String.downcase() |> String.trim()

            cond do
              not MapSet.member?(Constants.personal_paid_plans(), plan) ->
                acc

              status not in ["active", "canceled"] ->
                acc

              true ->
                renew_ms = Time.parse_ms(row["renews_at"])

                expired =
                  (status == "canceled" and renew_ms <= 0) or
                    (renew_ms > 0 and renew_ms <= DateTime.to_unix(now, :millisecond))

                if expired, do: acc, else: MapSet.put(acc, to_string(row["user_id"]))
            end
          end)

        _ ->
          MapSet.new()
      end

    boosted_colonies =
      case Db.query(
             "SELECT id, boost_tier FROM anticeil_community_hubs WHERE id != 'anticeil' AND COALESCE(boost_tier, 0) >= 1"
           ) do
        {:ok, rows} -> rows |> Enum.map(&to_string(&1["id"])) |> MapSet.new()
        _ -> MapSet.new()
      end

    %{activePersonalUsers: active_personal_users, boostedColonies: boosted_colonies}
  end

  defp to_datetime(%DateTime{} = value), do: value
  defp to_datetime(%NaiveDateTime{} = value), do: DateTime.from_naive!(value, "Etc/UTC")
  defp to_datetime(_), do: DateTime.utc_now()
end
