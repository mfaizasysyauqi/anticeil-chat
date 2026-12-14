defmodule Anticeil.Features.Copilot.Wallet do
  alias Anticeil.Core.Time
  alias Anticeil.Features.Billing.{Dew, Plans}
  alias Anticeil.Features.Copilot.{Db, Trials, Types, Utils}

  def get_or_sync_user_copilot_wallet(user_id, device_hash_raw \\ nil) do
    effective_sub = Plans.get_effective_user_plan(user_id)
    dew_balance = Dew.load_user_dew_balance(user_id)
    plan_tier = Utils.map_subscription_to_copilot_tier(effective_sub)
    paid_dew_seconds = max(0, round(dew_balance.paidDew * 60))
    water_dew_seconds = max(0, round(dew_balance.seasonalDew * 60))

    wallet = Db.get_wallet_from_store(user_id)

    device_hash =
      Utils.normalize_device_hash(device_hash_raw) || wallet[:deviceHash] || nil

    now = DateTime.utc_now()

    wallet =
      case wallet do
        nil ->
          %{
            userId: user_id,
            dewBalanceSeconds: paid_dew_seconds,
            warmupSecondsUsedToday: 0,
            warmupResetAt: get_next_utc_midnight_iso(),
            waterSecondsUsedToday: 0,
            waterResetAt: get_next_utc_midnight_iso(),
            planTier: plan_tier,
            deviceHash: device_hash,
            trialSecondsUsed: 0,
            trialCooldownUntil: nil,
            updatedAt: Time.to_js_iso(now)
          }

        wallet ->
          wallet
          |> Map.put(:planTier, plan_tier)
          |> then(fn w ->
            if device_hash && !w[:deviceHash], do: Map.put(w, :deviceHash, device_hash), else: w
          end)
          |> then(fn w ->
            if Time.parse_ms(w.warmupResetAt) <= DateTime.to_unix(now, :millisecond) do
              w
              |> Map.put(:warmupSecondsUsedToday, 0)
              |> Map.put(:warmupResetAt, get_next_utc_midnight_iso())
            else
              w
            end
          end)
          |> then(fn w ->
            if Time.parse_ms(w.waterResetAt) <= DateTime.to_unix(now, :millisecond) do
              w
              |> Map.put(:waterSecondsUsedToday, 0)
              |> Map.put(:waterResetAt, get_next_utc_midnight_iso())
            else
              w
            end
          end)
          |> then(fn w ->
            if w[:trialCooldownUntil] &&
                 Time.parse_ms(w.trialCooldownUntil) <= DateTime.to_unix(now, :millisecond) do
              w |> Map.put(:trialSecondsUsed, 0) |> Map.put(:trialCooldownUntil, nil)
            else
              w
            end
          end)
      end

    wallet =
      Map.put(
        wallet,
        :dewBalanceSeconds,
        effective_dew_seconds(wallet, paid_dew_seconds, water_dew_seconds)
      )

    wallet =
      if device_hash && plan_tier == "free" do
        device_trial = Trials.get_device_trial_record(device_hash)

        case device_trial do
          %{} = trial ->
            now_ms = DateTime.to_unix(now, :millisecond)

            trial =
              if trial[:cooldownUntil] && Time.parse_ms(trial.cooldownUntil) <= now_ms do
                trial = %{trial | trialSecondsUsed: 0, cooldownUntil: nil}
                Trials.save_device_trial_record(trial)
                trial
              else
                trial
              end

            wallet =
              if trial.trialSecondsUsed > wallet.trialSecondsUsed,
                do: Map.put(wallet, :trialSecondsUsed, trial.trialSecondsUsed),
                else: wallet

            wallet =
              if trial[:cooldownUntil] &&
                   (wallet[:trialCooldownUntil] == nil ||
                      trial.cooldownUntil > wallet.trialCooldownUntil),
                 do: Map.put(wallet, :trialCooldownUntil, trial.cooldownUntil),
                 else: wallet

            wallet

          _ ->
            wallet
        end
      else
        wallet
      end

    Db.save_wallet_to_store(wallet)
  end

  def get_user_dew_balance(user_id) do
    Dew.load_user_dew_balance(user_id).paidDew
  end

  def consume_dew_from_wallet(user_id, dew_cost) do
    result = Dew.spend_paid_dew(user_id, dew_cost)

    %{
      ok: result.ok,
      dewRemaining: result.balance.paidDew,
      seasonalDewOnly: result[:seasonalDewOnly]
    }
  end

  def credit_copilot_dew_seconds(user_id, added_dew) do
    Dew.credit_paid_dew(user_id, added_dew)
    get_or_sync_user_copilot_wallet(user_id)
  end

  def water_daily_limit_seconds(plan_tier), do: Types.water_daily_seconds(plan_tier)

  def water_seconds_remaining(wallet, plan_tier \\ nil) do
    tier = plan_tier || wallet[:planTier] || "free"
    max(0, Types.water_daily_seconds(tier) - (wallet[:waterSecondsUsedToday] || 0))
  end

  def effective_dew_seconds(wallet, paid_dew_seconds, water_dew_seconds) do
    max(0, paid_dew_seconds) + min(max(0, water_dew_seconds), water_seconds_remaining(wallet))
  end

  def get_next_utc_midnight_iso do
    now = DateTime.utc_now()
    seconds_today = now.hour * 3600 + now.minute * 60 + now.second
    tomorrow = DateTime.add(now, 86_400 - seconds_today, :second)
    Time.to_js_iso(tomorrow)
  end
end
