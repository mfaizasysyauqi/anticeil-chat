defmodule Anticeil.Features.Billing.Dew do
  alias Anticeil.Core.{Kv, Time}
  alias Anticeil.Features.Billing.Plans

  @daily_claim_dew 5

  def daily_claim_amount, do: @daily_claim_dew

  def get_current_dew_season(now_ms \\ System.system_time(:millisecond)) do
    wib = DateTime.from_unix!(now_ms + 7 * 3_600_000, :millisecond)
    year = wib.year
    month = wib.month

    {next_year, next_month} = if month == 12, do: {year + 1, 1}, else: {year, month + 1}

    next_month_start_utc_ms =
      :calendar.datetime_to_gregorian_seconds({{next_year, next_month, 1}, {0, 0, 0}}) * 1000 -
        7 * 3_600_000

    %{
      seasonKey: "#{year}-#{String.pad_leading(Integer.to_string(month), 2, "0")}",
      seasonLabel: Calendar.strftime(wib, "%B %Y"),
      seasonEndsAt:
        Time.to_js_iso(DateTime.from_unix!(next_month_start_utc_ms - 1, :millisecond))
    }
  end

  def claim_daily_dew(user_id) do
    Anticeil.Features.Billing.Tables.ensure_billing_tables()
    today = Date.utc_today()

    :global.trans({{:dew_balance, user_id}, self()}, fn ->
      case Anticeil.Core.Db.query(
             """
             INSERT INTO anticeil_dew_daily_claims (user_id, claim_date, amount)
             VALUES ($1, $2::date, $3)
             ON CONFLICT (user_id, claim_date) DO NOTHING
             RETURNING claim_date
             """,
             [user_id, today, @daily_claim_dew]
           ) do
        {:ok, [_ | _]} ->
          season = get_current_dew_season()
          current = read_or_migrate_dew_balance(user_id)

          balance =
            persist_dew_balance(
              user_id,
              current.paidDew,
              current.seasonalDew + @daily_claim_dew,
              season,
              current.currencyCode,
              false
            )

          %{claimed: true, amount: @daily_claim_dew, balance: balance}

        _ ->
          %{claimed: false, amount: 0, balance: read_or_migrate_dew_balance(user_id)}
      end
    end)
  end

  def load_user_dew_balance(user_id) do
    :global.trans({{:dew_balance, user_id}, self()}, fn ->
      read_or_migrate_dew_balance(user_id)
    end)
  end

  def credit_paid_dew(user_id, amount) do
    safe_add = max(0, to_amount(amount))

    :global.trans({{:dew_balance, user_id}, self()}, fn ->
      season = get_current_dew_season()
      current = read_or_migrate_dew_balance(user_id)

      if safe_add <= 0 do
        current
      else
        persist_dew_balance(
          user_id,
          current.paidDew + safe_add,
          current.seasonalDew,
          season,
          current.currencyCode,
          true
        )
      end
    end)
  end

  def credit_seasonal_dew(user_id, amount) do
    safe_add = max(0, to_amount(amount))

    :global.trans({{:dew_balance, user_id}, self()}, fn ->
      season = get_current_dew_season()
      current = read_or_migrate_dew_balance(user_id)

      if safe_add <= 0 do
        current
      else
        persist_dew_balance(
          user_id,
          current.paidDew,
          current.seasonalDew + safe_add,
          season,
          current.currencyCode,
          false
        )
      end
    end)
  end

  def spend_shop_dew(user_id, cost) do
    safe_cost = round_dew(cost)

    :global.trans({{:dew_balance, user_id}, self()}, fn ->
      season = get_current_dew_season()
      current = read_or_migrate_dew_balance(user_id)

      if safe_cost <= 0 or current.dew < safe_cost do
        %{ok: false, balance: current, seasonalUsed: 0, paidUsed: 0}
      else
        seasonal_used = round_dew(min(current.seasonalDew, safe_cost))
        paid_used = round_dew(safe_cost - seasonal_used)

        next_balance =
          persist_dew_balance(
            user_id,
            current.paidDew - paid_used,
            current.seasonalDew - seasonal_used,
            season,
            current.currencyCode,
            paid_used > 0
          )

        %{ok: true, balance: next_balance, seasonalUsed: seasonal_used, paidUsed: paid_used}
      end
    end)
  end

  def spend_paid_dew(user_id, cost) do
    safe_cost = round_dew(cost)

    :global.trans({{:dew_balance, user_id}, self()}, fn ->
      season = get_current_dew_season()
      current = read_or_migrate_dew_balance(user_id)

      if safe_cost <= 0 or current.paidDew < safe_cost do
        %{
          ok: false,
          balance: current,
          seasonalDewOnly: current.seasonalDew > 0 and current.paidDew < safe_cost
        }
      else
        next_balance =
          persist_dew_balance(
            user_id,
            current.paidDew - safe_cost,
            current.seasonalDew,
            season,
            current.currencyCode,
            true
          )

        %{ok: true, balance: next_balance, seasonalDewOnly: false}
      end
    end)
  end

  def set_paid_dew_from_wallet_seconds(user_id, dew_balance_seconds) do
    next_paid = round_dew(max(0, to_amount(dew_balance_seconds) / 60))

    :global.trans({{:dew_balance, user_id}, self()}, fn ->
      season = get_current_dew_season()
      current = read_or_migrate_dew_balance(user_id)

      persist_dew_balance(
        user_id,
        next_paid,
        current.seasonalDew,
        season,
        current.currencyCode,
        false
      )
    end)
  end

  def credit_subscription_dew_bonus(target_user_id, plan_id, order_id) do
    bonus = Map.get(Plans.plan_dew_rewards(), plan_id, 0)

    if bonus <= 0 or target_user_id in [nil, "", "me", "default-user"] do
      %{dewGranted: 0}
    else
      idempotency_key = "midtrans_dew_credited_#{order_id}"

      case Kv.get(idempotency_key, nil) || Kv.get("mayar_dew_credited_#{order_id}", nil) do
        %{} = already ->
          %{
            dewGranted: already["dewGranted"] || 0,
            newBalance: load_user_dew_balance(target_user_id)
          }

        _ ->
          new_balance = credit_paid_dew(target_user_id, bonus)

          Kv.set(idempotency_key, %{
            "dewGranted" => bonus,
            "planId" => plan_id,
            "creditedAt" => Time.now_iso()
          })

          %{dewGranted: bonus, newBalance: new_balance}
      end
    end
  end

  defp to_amount(value) do
    case to_number(value) do
      :invalid -> 0
      number -> number
    end
  end

  defp read_or_migrate_dew_balance(user_id) do
    season = get_current_dew_season()
    balance_key = "community_shop_balance_#{user_id}"
    raw = Kv.get(balance_key, nil)
    currency_code = (is_map(raw) && raw["currencyCode"]) || "IDR"

    if is_map(raw) and (is_number(raw["paidDew"]) or is_number(raw["seasonalDew"])) do
      paid_dew = round_dew(raw["paidDew"] || 0)
      stored_season = if is_binary(raw["seasonKey"]), do: raw["seasonKey"], else: season.seasonKey

      seasonal_dew =
        if stored_season == season.seasonKey, do: round_dew(raw["seasonalDew"] || 0), else: 0

      if stored_season != season.seasonKey or not is_number(raw["paidDew"]) or
           not is_number(raw["seasonalDew"]) or raw["seasonLabel"] != season.seasonLabel or
           raw["seasonEndsAt"] != season.seasonEndsAt do
        persist_dew_balance(user_id, paid_dew, seasonal_dew, season, currency_code, false)
      else
        build_dew_balance_dto(paid_dew, seasonal_dew, season, currency_code)
      end
    else
      legacy_dew =
        round_dew(
          cond do
            is_map(raw) and is_number(raw["dew"]) -> raw["dew"]
            is_map(raw) and is_number(raw["orbs"]) -> raw["orbs"]
            true -> 0
          end
        )

      legacy_dew =
        if legacy_dew == 1500 do
          claimed = Kv.get("community_quests_claimed_#{user_id}", [])
          if is_list(claimed) and claimed != [], do: legacy_dew, else: 0
        else
          legacy_dew
        end

      if raw != nil or legacy_dew > 0 do
        persist_dew_balance(user_id, legacy_dew, 0, season, currency_code, false)
      else
        build_dew_balance_dto(0, 0, season, currency_code)
      end
    end
  end

  defp persist_dew_balance(user_id, paid_dew, seasonal_dew, season, currency_code, sync_wallet) do
    dto = build_dew_balance_dto(paid_dew, seasonal_dew, season, currency_code)
    Kv.set("community_shop_balance_#{user_id}", dto)

    if sync_wallet do
      sync_paid_dew_to_copilot_wallet(user_id, dto.paidDew)
    end

    dto
  end

  defp sync_paid_dew_to_copilot_wallet(user_id, paid_dew) do
    next_seconds = max(0, round(paid_dew * 60))

    Anticeil.Core.Db.query(
      "UPDATE user_copilot_wallets SET dew_balance_seconds = $2, updated_at = NOW() WHERE user_id = $1",
      [user_id, next_seconds]
    )

    case Kv.get("copilot_wallet_#{user_id}", nil) do
      %{} = wallet ->
        Kv.set(
          "copilot_wallet_#{user_id}",
          wallet
          |> Map.put("dewBalanceSeconds", next_seconds)
          |> Map.put("updatedAt", Time.now_iso())
        )

      _ ->
        :ok
    end
  end

  defp build_dew_balance_dto(paid_dew_raw, seasonal_dew_raw, season, currency_code) do
    paid_dew = round_dew(paid_dew_raw)
    seasonal_dew = round_dew(seasonal_dew_raw)
    total_dew = round_dew(paid_dew + seasonal_dew)

    %{
      dew: total_dew,
      orbs: trunc(total_dew),
      paidDew: paid_dew,
      seasonalDew: seasonal_dew,
      waterDew: seasonal_dew,
      honeyDew: paid_dew,
      dailyClaimDew: @daily_claim_dew,
      seasonKey: season.seasonKey,
      seasonLabel: season.seasonLabel,
      seasonEndsAt: season.seasonEndsAt,
      currencyCode: currency_code
    }
  end

  defp round_dew(value) do
    value = to_number(value)
    if value == :invalid, do: 0, else: round(max(0, value) * 100) / 100
  end

  defp to_number(value) when is_number(value), do: value * 1.0
  defp to_number(_), do: :invalid
end
