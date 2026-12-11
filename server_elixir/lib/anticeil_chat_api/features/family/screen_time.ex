defmodule AnticeilChatApi.Features.Family.ScreenTime do
  alias AnticeilChatApi.Core.{Db, Kv}
  alias AnticeilChatApi.Features.Family.{Links, Shared, Types, Utils}

  def get_teen_monthly_spend_idr(teen_id) do
    db_sum =
      case Db.query(
             """
             SELECT COALESCE(SUM(amount), 0)::bigint AS total
             FROM anticeil_billing_transactions
             WHERE user_id = $1
               AND LOWER(status) = ANY($2::text[])
               AND DATE_TRUNC('month', created_at) = DATE_TRUNC('month', NOW())
               AND (
                 LOWER(plan_id) LIKE 'shop_%'
                 OR id LIKE 'AC-SHP-%'
                 OR id LIKE 'AC-GFT-%'
                 OR LOWER(plan_id) = 'colony_boost'
                 OR id LIKE 'AC-BST-%'
               )
             """,
             [teen_id, Shared.settled_statuses()]
           ) do
        {:ok, [row | _]} -> Types.to_number(row["total"]) |> round()
        _ -> 0
      end

    if db_sum > 0 do
      db_sum
    else
      kv_sum =
        case Kv.get("billing_transactions_#{teen_id}", []) do
          list when is_list(list) ->
            now = DateTime.utc_now()
            ym = "#{now.year}-#{now.month |> Integer.to_string() |> String.pad_leading(2, "0")}"

            Enum.reduce(list, 0, fn tx, acc ->
              created = to_string(tx["createdAt"] || tx["created_at"] || "")
              status = to_string(tx["status"] || "") |> String.downcase()
              pid = to_string(tx["planId"] || tx["plan_id"] || "") |> String.downcase()
              tid = to_string(tx["id"] || "")

              is_non_sub =
                String.starts_with?(pid, "shop_") or String.contains?(tid, "-SHP-") or
                  String.contains?(tid, "-GFT-") or pid == "colony_boost" or
                  String.contains?(tid, "-BST-")

              if String.starts_with?(created, ym) and status in Shared.settled_statuses() and
                   is_non_sub do
                acc + round(Types.to_number(tx["amount"]))
              else
                acc
              end
            end)

          _ ->
            0
        end

      max(db_sum, kv_sum)
    end
  end

  def get_today_screen_time_minutes(teen_id, timezone \\ "Asia/Jakarta") do
    %{dayKey: day_key} = Utils.get_date_parts_in_timezone(DateTime.utc_now(), timezone)
    value = Kv.get("family_screentime_usage_#{teen_id}_#{day_key}", 0)
    max(0, Types.to_number(value))
  end

  def increment_today_screen_time_minutes(teen_id, delta_minutes \\ 1) do
    restrictions = compute_active_restrictions_for_teen(teen_id)

    links =
      Links.list_family_links_for_user(teen_id)
      |> Enum.filter(&(&1.status == "active" and &1.teenId == teen_id))

    tz = (List.first(links) && List.first(links).screenTime.timezone) || "Asia/Jakarta"
    %{dayKey: day_key} = Utils.get_date_parts_in_timezone(DateTime.utc_now(), tz)
    key = "family_screentime_usage_#{teen_id}_#{day_key}"
    current = Types.to_number(Kv.get(key, 0))

    if not restrictions.isScreenTimeBlocked and delta_minutes > 0 and delta_minutes <= 10 do
      Kv.set(key, min(1440, current + delta_minutes))
    end

    compute_active_restrictions_for_teen(teen_id)
  end

  def compute_active_restrictions_for_teen(teen_id) do
    links =
      Links.list_family_links_for_user(teen_id)
      |> Enum.filter(&(&1.status == "active" and &1.teenId == teen_id))

    initial = %{
      mergedSafeguards: Types.default_safeguards(),
      isScreenTimeBlocked: false,
      screenTimeReason: nil,
      screenTimeUnlockLabel: nil,
      strictestDailyLimit: nil,
      strictestBedtime: nil,
      blockedByGuardianId: nil,
      usedMinutesToday: 0,
      hasSpendingCap: false,
      minMonthlyCap: nil
    }

    acc =
      Enum.reduce(links, initial, fn link, acc ->
        sg = link.safeguards

        merged =
          acc.mergedSafeguards
          |> then(fn m ->
            if sg.lockSensitiveFilters, do: %{m | lockSensitiveFilters: true}, else: m
          end)
          |> then(fn m -> if sg.blockMatureMedia, do: %{m | blockMatureMedia: true}, else: m end)
          |> then(fn m ->
            if sg.blockGraphicMedia, do: %{m | blockGraphicMedia: true}, else: m
          end)
          |> then(fn m ->
            if sg.restrictDmsToFriendsOnly, do: %{m | restrictDmsToFriendsOnly: true}, else: m
          end)
          |> then(fn m ->
            if sg.restrictFriendRequests, do: %{m | restrictFriendRequests: true}, else: m
          end)
          |> then(fn m ->
            if sg.blockAgeRestrictedCommands, do: %{m | blockAgeRestrictedCommands: true}, else: m
          end)
          |> then(fn m ->
            if sg.blockNsfwColonies, do: %{m | blockNsfwColonies: true}, else: m
          end)

        acc =
          if link.spendingCap.enabled do
            min_cap =
              if acc.minMonthlyCap == nil,
                do: link.spendingCap.monthlyCapIdr,
                else: min(acc.minMonthlyCap, link.spendingCap.monthlyCapIdr)

            %{acc | hasSpendingCap: true, minMonthlyCap: min_cap, mergedSafeguards: merged}
          else
            %{acc | mergedSafeguards: merged}
          end

        if link.screenTime.enabled do
          st = link.screenTime
          now_parts = Utils.get_date_parts_in_timezone(DateTime.utc_now(), st.timezone)
          mins_used = get_today_screen_time_minutes(teen_id, st.timezone)

          daily_limit =
            if acc.strictestDailyLimit == nil,
              do: st.dailyLimitMinutes,
              else: min(acc.strictestDailyLimit, st.dailyLimitMinutes)

          acc = %{
            acc
            | usedMinutesToday: max(acc.usedMinutesToday, mins_used),
              strictestDailyLimit: daily_limit
          }

          cond do
            st.allowedDays != [] and now_parts.weekday not in st.allowedDays ->
              %{
                acc
                | isScreenTimeBlocked: true,
                  screenTimeReason:
                    "Akses Anticeil dinonaktifkan pada hari ini sesuai jadwal Family Center Wali.",
                  screenTimeUnlockLabel: "Hari aktif berikutnya sesuai jadwal",
                  blockedByGuardianId: link.guardianId
              }

            st.bedtimeEnabled and
                Utils.is_time_in_bedtime_window(now_parts.hhmm, st.bedtimeStart, st.bedtimeEnd) ->
              %{
                acc
                | isScreenTimeBlocked: true,
                  strictestBedtime: %{start: st.bedtimeStart, end: st.bedtimeEnd},
                  screenTimeReason:
                    "Waktu istirahat aktif (#{st.bedtimeStart} – #{st.bedtimeEnd}).",
                  screenTimeUnlockLabel: "Dibuka kembali pukul #{st.bedtimeEnd}",
                  blockedByGuardianId: link.guardianId
              }

            mins_used >= st.dailyLimitMinutes ->
              %{
                acc
                | isScreenTimeBlocked: true,
                  screenTimeReason:
                    "Batas waktu layar harian (#{st.dailyLimitMinutes} menit/hari) telah tercapai.",
                  screenTimeUnlockLabel: "Di-reset besok pukul 00:00",
                  blockedByGuardianId: link.guardianId
              }

            true ->
              acc
          end
        else
          acc
        end
      end)

    monthly_spent_idr = get_teen_monthly_spend_idr(teen_id)

    remaining_cap_idr =
      if acc.hasSpendingCap and acc.minMonthlyCap != nil do
        max(0, acc.minMonthlyCap - monthly_spent_idr)
      else
        nil
      end

    blocked_by_guardian_name =
      if acc.blockedByGuardianId do
        Utils.resolve_user_summary_by_id(acc.blockedByGuardianId).name
      else
        nil
      end

    %{
      isSupervised: links != [],
      guardianCount: length(links),
      isScreenTimeBlocked: acc.isScreenTimeBlocked,
      screenTimeReason: acc.screenTimeReason,
      screenTimeUnlockLabel: acc.screenTimeUnlockLabel,
      usedMinutesToday: acc.usedMinutesToday,
      dailyLimitMinutes: acc.strictestDailyLimit,
      bedtimeRange: acc.strictestBedtime,
      blockedByGuardianName: blocked_by_guardian_name,
      spendingCap: %{
        enabled: acc.hasSpendingCap,
        monthlyCapIdr: acc.minMonthlyCap,
        monthlySpentIdr: monthly_spent_idr,
        remainingCapIdr: remaining_cap_idr
      },
      enforcedSafeguards: acc.mergedSafeguards
    }
  end
end
