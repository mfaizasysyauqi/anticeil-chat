defmodule AnticeilChatApi.Features.Community.Boost.Schedule do
  alias AnticeilChatApi.Core.Time

  @max_safe_integer 9_007_199_254_740_991

  def compute_boost_tier(boosts_count) do
    count = max(0, to_integer(boosts_count, 0))

    cond do
      count >= 14 -> 3
      count >= 7 -> 2
      count >= 2 -> 1
      true -> 0
    end
  end

  def add_calendar_months_utc(from, months \\ 1) do
    base = to_datetime(from)

    orig_day = base.day
    total_months = base.year * 12 + (base.month - 1) + months
    target_year = Integer.floor_div(total_months, 12)
    target_month = Integer.mod(total_months, 12) + 1
    max_day = Date.days_in_month(%Date{year: target_year, month: target_month, day: 1})
    clamped_day = min(orig_day, max_day)

    {:ok, naive} =
      NaiveDateTime.new(
        target_year,
        target_month,
        clamped_day,
        base.hour,
        base.minute,
        base.second,
        base.microsecond
      )

    DateTime.from_naive!(naive, "Etc/UTC")
  end

  def evaluate_boost_reset(records, now_input \\ DateTime.utc_now()) do
    now = to_datetime(now_input)
    now_ms = DateTime.to_unix(now, :millisecond)
    now_iso = Time.to_js_iso(now)

    {active_records, newly_expired} =
      Enum.reduce(records || [], {[], []}, fn rec, {active, expired} ->
        if is_map(rec) do
          count = max(1, to_integer(rec[:boostCount], 1))
          exp_ms = Time.parse_ms(rec[:expiresAt])

          if rec[:status] == "active" do
            if exp_ms > 0 and exp_ms <= now_ms do
              {active,
               [
                 rec
                 |> Map.put(:boostCount, count)
                 |> Map.put(:status, "expired")
                 |> Map.put(:expiredAt, rec[:expiredAt] || now_iso)
                 | expired
               ]}
            else
              {[Map.put(rec, :boostCount, count) | active], expired}
            end
          else
            {active, expired}
          end
        else
          {active, expired}
        end
      end)

    active_records =
      Enum.sort_by(active_records, fn rec ->
        ms = Time.parse_ms(rec[:expiresAt])
        if ms == 0, do: @max_safe_integer, else: ms
      end)

    active_boosts_count =
      Enum.reduce(active_records, 0, fn rec, sum -> sum + rec[:boostCount] end)

    active_boost_tier = compute_boost_tier(active_boosts_count)

    {tranche_order, tranche_map} =
      Enum.reduce(active_records, {[], %{}}, fn rec, {order, map} ->
        exp_ms = Time.parse_ms(rec[:expiresAt])
        start_ms = Time.parse_ms(rec[:startedAt])

        key =
          if exp_ms == 0 do
            rec[:id]
          else
            expires_iso = Time.to_js_iso(DateTime.from_unix!(exp_ms, :millisecond))
            expires_iso
          end

        expires_at =
          if exp_ms == 0,
            do: rec[:expiresAt],
            else: Time.to_js_iso(DateTime.from_unix!(exp_ms, :millisecond))

        started_at =
          if start_ms == 0,
            do: rec[:startedAt],
            else: Time.to_js_iso(DateTime.from_unix!(start_ms, :millisecond))

        billing_day =
          if exp_ms == 0 do
            1
          else
            DateTime.from_unix!(exp_ms, :millisecond).day
          end

        case Map.get(map, key) do
          nil ->
            {order ++ [key],
             Map.put(map, key, %{
               startedAt: started_at,
               expiresAt: expires_at,
               billingDayOfMonth: billing_day,
               boostCount: rec[:boostCount],
               source: rec[:source]
             })}

          existing ->
            {order,
             Map.put(map, key, %{existing | boostCount: existing.boostCount + rec[:boostCount]})}
        end
      end)

    {schedule, _running} =
      Enum.reduce(tranche_order, {[], active_boosts_count}, fn key,
                                                               {schedule, running_remaining} ->
        tranche = Map.fetch!(tranche_map, key)
        running_remaining = max(0, running_remaining - tranche.boostCount)
        isolated_remaining = max(0, active_boosts_count - tranche.boostCount)

        entry = %{
          startedAt: tranche.startedAt,
          expiresAt: tranche.expiresAt,
          billingDayOfMonth: tranche.billingDayOfMonth,
          boostCount: tranche.boostCount,
          source: tranche.source,
          projectedRemainingAfterThisReset: running_remaining,
          projectedTierAfterThisReset: compute_boost_tier(running_remaining),
          isolatedRemainingIfExpired: isolated_remaining,
          isolatedTierIfExpired: compute_boost_tier(isolated_remaining)
        }

        {schedule ++ [entry], running_remaining}
      end)

    %{
      activeRecords: active_records,
      newlyExpiredRecords: Enum.reverse(newly_expired),
      activeBoostsCount: active_boosts_count,
      activeBoostTier: active_boost_tier,
      nextResetAt:
        case schedule do
          [first | _] -> first.expiresAt
          [] -> nil
        end,
      schedule: schedule
    }
  end

  def map_booster_row(r) do
    started_at =
      cond do
        r["started_at"] -> to_datetime(r["started_at"])
        r["created_at"] -> to_datetime(r["created_at"])
        true -> DateTime.utc_now()
      end

    expires_at =
      if r["expires_at"],
        do: to_datetime(r["expires_at"]),
        else: add_calendar_months_utc(started_at, 1)

    %{
      id: to_string(r["id"]),
      hubId: to_string(r["hub_id"]),
      userId: to_string(r["user_id"]),
      boostCount: max(1, to_integer(r["boost_count"], 1)),
      startedAt: Time.to_js_iso(started_at),
      expiresAt: Time.to_js_iso(expires_at),
      status: r["status"] || "active",
      source: r["source"] || "manual",
      expiredAt: Time.to_js_iso(r["expired_at"])
    }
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

  defp to_integer(value, _default) when is_integer(value), do: value
  defp to_integer(value, _default) when is_float(value), do: trunc(value)

  defp to_integer(value, default) when is_binary(value) do
    case Integer.parse(value) do
      {number, _} -> number
      :error -> default
    end
  end

  defp to_integer(_, default), do: default
end
