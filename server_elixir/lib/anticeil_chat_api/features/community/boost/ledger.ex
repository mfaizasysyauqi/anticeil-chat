defmodule AnticeilChatApi.Features.Community.Boost.Ledger do
  alias AnticeilChatApi.Core.Db
  alias AnticeilChatApi.Features.Community.Boost.Schedule

  @schema_key {__MODULE__, :schema_ready}
  @sweep_key {__MODULE__, :last_sweep_at}

  @create_schema """
  CREATE TABLE IF NOT EXISTS anticeil_community_boosters (
    id VARCHAR(128) PRIMARY KEY,
    hub_id VARCHAR(128) NOT NULL,
    user_id VARCHAR(128) NOT NULL,
    boost_count INT NOT NULL DEFAULT 1,
    started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    expired_at TIMESTAMP WITH TIME ZONE,
    source VARCHAR(32) NOT NULL DEFAULT 'manual',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  )
  """

  @alter_schema """
  ALTER TABLE anticeil_community_boosters ADD COLUMN IF NOT EXISTS boost_count INT NOT NULL DEFAULT 1;
  ALTER TABLE anticeil_community_boosters ADD COLUMN IF NOT EXISTS started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW();
  ALTER TABLE anticeil_community_boosters ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP WITH TIME ZONE;
  ALTER TABLE anticeil_community_boosters ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'active';
  ALTER TABLE anticeil_community_boosters ADD COLUMN IF NOT EXISTS expired_at TIMESTAMP WITH TIME ZONE;
  ALTER TABLE anticeil_community_boosters ADD COLUMN IF NOT EXISTS source VARCHAR(32) NOT NULL DEFAULT 'manual';
  CREATE INDEX IF NOT EXISTS idx_acb_hub_status_exp ON anticeil_community_boosters (hub_id, status, expires_at);
  CREATE INDEX IF NOT EXISTS idx_acb_status_exp ON anticeil_community_boosters (status, expires_at) WHERE status = 'active';
  """

  @backfill_expiry """
  UPDATE anticeil_community_boosters
  SET started_at = COALESCE(started_at, created_at, NOW()),
      expires_at = COALESCE(started_at, created_at, NOW()) + INTERVAL '1 month',
      status = COALESCE(status, 'active'),
      boost_count = GREATEST(1, COALESCE(boost_count, 1))
  WHERE expires_at IS NULL
  """

  @backfill_legacy """
  INSERT INTO anticeil_community_boosters (
    id, hub_id, user_id, boost_count, started_at, expires_at, status, source, created_at
  )
  SELECT
    'bst_legacy_' || h.id,
    h.id,
    COALESCE(h.owner_id, 'system'),
    GREATEST(0, COALESCE(h.boosts_count, 0) - COALESCE(b.active_sum, 0)),
    COALESCE(h.updated_at, h.created_at, NOW()),
    COALESCE(h.updated_at, h.created_at, NOW()) + INTERVAL '1 month',
    'active',
    'legacy',
    COALESCE(h.updated_at, h.created_at, NOW())
  FROM anticeil_community_hubs h
  LEFT JOIN (
    SELECT hub_id, SUM(GREATEST(1, COALESCE(boost_count, 1)))::int AS active_sum
    FROM anticeil_community_boosters
    WHERE COALESCE(status, 'active') = 'active'
    GROUP BY hub_id
  ) b ON b.hub_id = h.id
  WHERE h.id != 'anticeil'
    AND COALESCE(h.boosts_count, 0) > COALESCE(b.active_sum, 0)
  ON CONFLICT (id) DO NOTHING
  """

  def ensure_schema do
    if :persistent_term.get(@schema_key, false) and table_exists?("anticeil_community_boosters") do
      :ok
    else
      with {:ok, _} <- Db.exec_script(@create_schema),
           {:ok, _} <- Db.exec_script(@alter_schema) do
        Db.query(@backfill_expiry)
        Db.query(@backfill_legacy)
        :persistent_term.put(@schema_key, true)
        :ok
      end
    end
  end

  def recompute_hub_boost_summary(hub_id, now_input \\ DateTime.utc_now()) do
    now = to_datetime(now_input)

    hub_rows =
      Db.query(
        "SELECT boosts_count, boost_tier FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
        [
          hub_id
        ]
      )

    {previous_count, previous_tier} =
      case hub_rows do
        {:ok, [row | _]} -> {to_int(row["boosts_count"]), to_int(row["boost_tier"])}
        _ -> {0, 0}
      end

    active_rows =
      case Db.query(
             """
             SELECT * FROM anticeil_community_boosters
             WHERE hub_id = $1 AND COALESCE(status, 'active') = 'active'
             ORDER BY expires_at ASC, started_at ASC
             """,
             [hub_id]
           ) do
        {:ok, rows} -> rows
        _ -> []
      end

    evaluated =
      Schedule.evaluate_boost_reset(Enum.map(active_rows, &Schedule.map_booster_row/1), now)

    if previous_count != evaluated.activeBoostsCount or previous_tier != evaluated.activeBoostTier do
      Db.query(
        "UPDATE anticeil_community_hubs SET boosts_count = $1, boost_tier = $2, updated_at = NOW() WHERE id = $3",
        [evaluated.activeBoostsCount, evaluated.activeBoostTier, hub_id]
      )
    end

    %{
      hubId: hub_id,
      boostsCount: evaluated.activeBoostsCount,
      boostTier: evaluated.activeBoostTier,
      previousCount: previous_count,
      previousTier: previous_tier,
      nextResetAt: evaluated.nextResetAt,
      activeBoosts: evaluated.activeRecords,
      schedule: evaluated.schedule
    }
  end

  def sync_expired_colony_boosts(options \\ []) do
    ensure_schema()
    now = to_datetime(Keyword.get(options, :now, DateTime.utc_now()))
    hub_id = Keyword.get(options, :hub_id)

    expired_rows =
      if hub_id do
        case Db.query(
               """
               UPDATE anticeil_community_boosters
               SET status = 'expired', expired_at = COALESCE(expired_at, $1)
               WHERE hub_id = $2
                 AND COALESCE(status, 'active') = 'active'
                 AND expires_at IS NOT NULL
                 AND expires_at <= $1
               RETURNING id, hub_id, user_id, boost_count, started_at, expires_at
               """,
               [now, hub_id]
             ) do
          {:ok, rows} -> rows
          _ -> []
        end
      else
        case Db.query(
               """
               UPDATE anticeil_community_boosters
               SET status = 'expired', expired_at = COALESCE(expired_at, $1)
               WHERE COALESCE(status, 'active') = 'active'
                 AND expires_at IS NOT NULL
                 AND expires_at <= $1
               RETURNING id, hub_id, user_id, boost_count, started_at, expires_at
               """,
               [now]
             ) do
          {:ok, rows} -> rows
          _ -> []
        end
      end

    hub_ids =
      expired_rows
      |> Enum.map(&to_string(&1["hub_id"]))
      |> MapSet.new()
      |> then(fn set -> if hub_id, do: MapSet.put(set, hub_id), else: set end)

    affected_hubs =
      Enum.map(MapSet.to_list(hub_ids), fn id ->
        expired_for_hub =
          expired_rows
          |> Enum.filter(&(to_string(&1["hub_id"]) == id))
          |> Enum.reduce(0, fn row, acc -> acc + max(1, to_int(row["boost_count"], 1)) end)

        summary = recompute_hub_boost_summary(id, now)

        changed =
          summary.previousCount != summary.boostsCount or
            summary.previousTier != summary.boostTier

        if changed do
          log_id = "aud_bst_exp_#{System.system_time(:millisecond)}_#{random_suffix()}"

          Db.query(
            """
            INSERT INTO anticeil_community_audit_log (id, hub_id, action, actor_name, target_name, details, created_at)
            VALUES ($1, $2, 'SERVER_BOOST_EXPIRED', 'Sistem', $3, $4, NOW())
            """,
            [
              log_id,
              id,
              "Level #{summary.previousTier} -> Level #{summary.boostTier}",
              Jason.encode!(%{
                previousCount: summary.previousCount,
                newCount: summary.boostsCount,
                previousTier: summary.previousTier,
                newTier: summary.boostTier,
                expiredBoosts: expired_for_hub
              })
            ]
          )

          on_tier_changed = Keyword.get(options, :on_tier_changed)

          if summary.previousTier != summary.boostTier and is_function(on_tier_changed, 3) do
            try do
              on_tier_changed.(id, summary.previousTier, summary.boostTier)
            rescue
              _ -> :ok
            end
          end
        end

        if changed or expired_for_hub > 0 do
          %{
            hubId: id,
            previousCount: summary.previousCount,
            previousTier: summary.previousTier,
            boostsCount: summary.boostsCount,
            boostTier: summary.boostTier
          }
        end
      end)
      |> Enum.reject(&is_nil/1)

    %{
      expiredGrantCount: length(expired_rows),
      expiredBoostCount:
        Enum.reduce(expired_rows, 0, fn row, sum ->
          sum + max(1, to_int(row["boost_count"], 1))
        end),
      affectedHubs: affected_hubs
    }
  end

  def get_colony_boost_status(hub_id, options \\ []) do
    now = to_datetime(Keyword.get(options, :now, DateTime.utc_now()))
    sync_expired_colony_boosts(hub_id: hub_id, now: now)
    summary = recompute_hub_boost_summary(hub_id, now)

    %{
      hubId: summary.hubId,
      boostsCount: summary.boostsCount,
      boostTier: summary.boostTier,
      nextResetAt: summary.nextResetAt,
      activeBoosts: summary.activeBoosts,
      schedule: summary.schedule
    }
  end

  def record_boost_grant(input) do
    ensure_schema()
    count = max(1, to_int(input[:count], 1))
    started = to_datetime(input[:startedAt] || DateTime.utc_now())

    expires =
      if input[:expiresAt],
        do: to_datetime(input[:expiresAt]),
        else: Schedule.add_calendar_months_utc(started, 1)

    grant_id =
      "bst_#{input.hubId}_#{input.userId}_#{System.system_time(:millisecond)}_#{random_suffix()}"

    source = input[:source] || "manual"

    Db.query(
      """
      INSERT INTO anticeil_community_boosters
        (id, hub_id, user_id, boost_count, started_at, expires_at, status, source, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, 'active', $7, $5)
      """,
      [grant_id, input.hubId, input.userId, count, started, expires, source]
    )

    summary = recompute_hub_boost_summary(input.hubId, started)

    summary
    |> Map.put(:grantedRecord, %{
      id: grant_id,
      hubId: input.hubId,
      userId: input.userId,
      boostCount: count,
      startedAt: AnticeilChatApi.Core.Time.to_js_iso(started),
      expiresAt: AnticeilChatApi.Core.Time.to_js_iso(expires),
      status: "active",
      source: source
    })
  end

  def maybe_sync_expired_boosts_throttled(options \\ []) do
    interval = Keyword.get(options, :min_interval_ms, 30_000)
    now_ms = System.system_time(:millisecond)

    if now_ms - :persistent_term.get(@sweep_key, 0) < interval do
      :ok
    else
      :persistent_term.put(@sweep_key, now_ms)

      case sync_expired_colony_boosts(now: DateTime.from_unix!(now_ms, :millisecond)) do
        _ -> :ok
      end
    end
  rescue
    _ ->
      :persistent_term.put(@sweep_key, 0)
      :ok
  end

  defp table_exists?(table_name) do
    case Db.query("SELECT to_regclass($1) AS oid", [table_name]) do
      {:ok, [row | _]} -> row["oid"] != nil
      _ -> false
    end
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(4) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end

  defp to_int(value, default \\ 0) do
    case value do
      nil ->
        default

      int when is_integer(int) ->
        int

      float when is_float(float) ->
        trunc(float)

      binary when is_binary(binary) ->
        case Integer.parse(binary) do
          {int, _} -> int
          :error -> default
        end

      %Decimal{} = decimal ->
        Decimal.to_integer(decimal)

      _ ->
        default
    end
  end

  defp to_datetime(%DateTime{} = value), do: value
  defp to_datetime(%NaiveDateTime{} = value), do: DateTime.from_naive!(value, "Etc/UTC")

  defp to_datetime(value) when is_binary(value) do
    case DateTime.from_iso8601(value) do
      {:ok, dt, _} -> dt
      _ -> DateTime.utc_now()
    end
  end

  defp to_datetime(_), do: DateTime.utc_now()
end
