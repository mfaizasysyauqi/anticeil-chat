defmodule Anticeil.Features.Copilot.Entitlement do
  alias Anticeil.Config.Env
  alias Anticeil.Core.{Kv, Time, Users}
  alias Anticeil.Features.Billing.Dew
  alias Anticeil.Features.Copilot.{Db, Trials, Types, Utils, Wallet}

  def get_next_utc_midnight_iso, do: Wallet.get_next_utc_midnight_iso()

  def get_daily_spend_key do
    "copilot_daily_spend_#{Date.utc_today() |> Date.to_iso8601()}"
  end

  def get_circuit_breaker_status do
    cap_usd = Env.copilot_daily_spend_cap_usd()
    rec = Kv.get(get_daily_spend_key(), %{"spentUsd" => 0})
    spent = to_number(is_map(rec) && rec["spentUsd"])

    %{tripped: spent >= cap_usd, spentUsdToday: Float.round(spent * 1.0, 4), capUsd: cap_usd}
  end

  def get_user_daily_spend_key(user_id) do
    "copilot_user_spend_#{Date.utc_today() |> Date.to_iso8601()}_#{user_id}"
  end

  def get_user_circuit_breaker_status(user_id, plan_tier) do
    rec = Kv.get(get_user_daily_spend_key(user_id), %{"spentUsd" => 0})
    spent = to_number(is_map(rec) && rec["spentUsd"])

    if plan_tier == "free" do
      cap_usd = Env.copilot_free_user_daily_spend_cap_usd()
      %{tripped: spent >= cap_usd, spentUsdToday: Float.round(spent * 1.0, 4), capUsd: cap_usd}
    else
      %{tripped: false, spentUsdToday: Float.round(spent * 1.0, 4), capUsd: nil}
    end
  end

  def record_copilot_api_spend_usd(user_id, delta_usd) do
    if is_number(delta_usd) and delta_usd > 0 do
      record_daily_spend(get_daily_spend_key(), delta_usd)

      if user_id not in [nil, ""] do
        record_daily_spend(get_user_daily_spend_key(user_id), delta_usd)
      end
    end

    :ok
  end

  defp record_daily_spend(key, delta_usd) do
    rec = Kv.get(key, %{"spentUsd" => 0})
    next = to_number(is_map(rec) && rec["spentUsd"]) + delta_usd
    Kv.set(key, %{"spentUsd" => Float.round(next * 1.0, 6), "updatedAt" => Time.now_iso()})
  end

  def build_copilot_entitlement_state(user_id, device_hash_raw \\ nil) do
    wallet = Wallet.get_or_sync_user_copilot_wallet(user_id, device_hash_raw)
    dew_bal = Dew.load_user_dew_balance(user_id)
    voices_raw = Db.list_voice_profiles_for_user(user_id)

    custom_voices =
      Enum.filter(voices_raw, &(&1.provider == "custom_clone" and &1.ownerUserId == user_id))

    private_voices = Enum.filter(custom_voices, &(&1[:shareToCommunity] != true))

    free_warmup_limit = Env.copilot_free_warmup_daily_seconds()
    warmup_daily_limit = if wallet.planTier == "free", do: free_warmup_limit, else: nil

    warmup_remaining =
      if warmup_daily_limit != nil,
        do: max(0, warmup_daily_limit - wallet.warmupSecondsUsedToday),
        else: nil

    free_trial_limit = Env.copilot_free_trial_seconds()

    in_cooldown =
      wallet[:trialCooldownUntil] != nil and
        Time.parse_ms(wallet.trialCooldownUntil) > System.system_time(:millisecond)

    free_trial_remaining =
      if in_cooldown, do: 0, else: max(0, free_trial_limit - wallet.trialSecondsUsed)

    payg_discount = if wallet.planTier in ["nectar", "royal"], do: 15, else: 0
    circuit_breaker = get_circuit_breaker_status()
    user_circuit_breaker = get_user_circuit_breaker_status(user_id, wallet.planTier)
    profile = Users.get_db_user_profile(user_id)
    voices_source = if voices_raw != [], do: voices_raw, else: Types.default_kokoro_presets()

    voices =
      Enum.map(voices_source, fn voice ->
        unlocked =
          if voice[:shareToCommunity] == true do
            true
          else
            voice[:ownerUserId] in [nil, user_id] or wallet.planTier == "royal"
          end

        Map.put(voice, :unlocked, unlocked)
      end)

    topup_packs =
      Types.copilot_dew_packs()
      |> Map.values()
      |> Enum.map(fn pack ->
        final_price =
          if payg_discount > 0,
            do: round(pack.priceIdr * (100 - payg_discount) / 100),
            else: pack.priceIdr

        Map.put(pack, :finalPriceIdr, final_price)
      end)

    %{
      wallet: wallet,
      dewMinutesRemaining: Float.round(wallet.dewBalanceSeconds / 60, 2),
      seasonalDewBalance: dew_bal.seasonalDew,
      seasonKey: dew_bal.seasonKey,
      seasonLabel: dew_bal.seasonLabel,
      seasonEndsAt: dew_bal.seasonEndsAt,
      warmupDailyLimitSeconds: warmup_daily_limit,
      warmupSecondsRemaining: warmup_remaining,
      waterDailyLimitSeconds: Wallet.water_daily_limit_seconds(wallet.planTier),
      waterSecondsRemaining: Wallet.water_seconds_remaining(wallet),
      freeTrialLimitSeconds: free_trial_limit,
      freeTrialRemainingSeconds: free_trial_remaining,
      ssoEnabled: wallet.planTier == "royal",
      customCloneMaxSlots:
        case wallet.planTier do
          "royal" -> 2
          "nectar" -> 1
          _ -> 0
        end,
      customCloneUsedSlots: length(private_voices),
      customCloneDonatedCount: length(custom_voices) - length(private_voices),
      paygDiscountPct: payg_discount,
      voices: voices,
      circuitBreaker: circuit_breaker,
      userCircuitBreaker: user_circuit_breaker,
      topupPacks: topup_packs,
      accountVerified: profile != nil and profile.email != nil
    }
  end

  def authorize_copilot_mode_start(params) do
    state = build_copilot_entitlement_state(params.userId, params[:deviceHash])
    wallet = state.wallet
    circuit_breaker = state.circuitBreaker
    user_circuit_breaker = state.userCircuitBreaker

    cond do
      user_circuit_breaker.tripped ->
        {:error,
         %{
           code: "USER_CIRCUIT_BREAKER",
           message:
             "Batas pemakaian AI harian akun ini tercapai. Coba lagi besok atau upgrade paket untuk melanjutkan."
         }}

      circuit_breaker.tripped and wallet.planTier == "free" and wallet.dewBalanceSeconds < 60 ->
        {:error,
         %{
           code: "GLOBAL_CIRCUIT_BREAKER",
           message:
             "Kapasitas gratis sedang antre karena lonjakan trafik. Silakan coba beberapa saat lagi atau isi saldo Dew."
         }}

      params.mode == "warm_up" ->
        if wallet.planTier == "free" and (state.warmupSecondsRemaining || 0) <= 0 do
          {:error,
           %{
             code: "WARMUP_QUOTA_EXHAUSTED",
             message:
               "Kuota gratis Warm-up 15 menit hari ini sudah habis. Upgrade ke Pollen/Nectar/Royal untuk akses tak terbatas."
           }}
        else
          session = create_session(params, wallet)

          {:ok,
           %{session: session, isTrial: false, remainingSeconds: state.warmupSecondsRemaining}}
        end

      true ->
        rate_per_min = Utils.get_dew_rate_per_minute(params.mode)
        required_seconds = max(1, ceil(rate_per_min * 5))

        cond do
          wallet.dewBalanceSeconds >= required_seconds ->
            session = create_session(params, wallet)

            {:ok,
             %{
               session: session,
               isTrial: false,
               remainingSeconds: floor(wallet.dewBalanceSeconds / rate_per_min)
             }}

          wallet.planTier == "free" ->
            cond do
              not state.accountVerified ->
                {:error,
                 %{
                   code: "VERIFICATION_REQUIRED",
                   message:
                     "Verifikasi email / akun Google diperlukan sebelum memulai sesi uji coba Live atau Interview."
                 }}

              state.freeTrialRemainingSeconds <= 0 ->
                {:error,
                 %{
                   code: "FREE_TRIAL_COOLDOWN",
                   message:
                     "Batas uji coba gratis (4 menit per perangkat) telah habis dan sedang cooldown. Isi saldo Dew untuk lanjut.",
                   cooldownUntil: wallet[:trialCooldownUntil]
                 }}

              true ->
                session = create_session(params, wallet)

                {:ok,
                 %{
                   session: session,
                   isTrial: true,
                   remainingSeconds: state.freeTrialRemainingSeconds
                 }}
            end

          true ->
            if state.waterSecondsRemaining <= 0 and state.seasonalDewBalance > 0 do
              {:error,
               %{
                 code: "WATER_DAILY_LIMIT",
                 message:
                   "Batas harian Water Dew sudah habis. Lanjutkan dengan Honey Dew atau upgrade paket."
               }}
            else
              {:error,
               %{
                 code: "INSUFFICIENT_DEW",
                 message: "Saldo Dew habis. Silakan isi saldo Dew untuk melanjutkan sesi live."
               }}
            end
        end
    end
  end

  def meter_copilot_heartbeat(params) do
    step_sec = params.deltaSeconds |> round() |> max(1) |> min(30)
    wallet = Wallet.get_or_sync_user_copilot_wallet(params.userId, params[:deviceHash])
    session = Db.get_copilot_session(params.sessionId)
    mode = params[:mode] || (session && session.mode) || "interview"

    cond do
      session && session.userId != params.userId ->
        %{
          ok: false,
          exhausted: true,
          code: "FORBIDDEN",
          session: session,
          wallet: wallet,
          dewMinutesRemaining: Float.round(wallet.dewBalanceSeconds / 60, 2),
          warmupSecondsRemaining: warmup_remaining(wallet),
          freeTrialRemainingSeconds:
            max(0, Env.copilot_free_trial_seconds() - wallet.trialSecondsUsed)
        }

      mode == "warm_up" ->
        meter_warmup(step_sec, wallet, session)

      true ->
        meter_paid(step_sec, wallet, session, mode, params)
    end
  end

  defp meter_warmup(step_sec, wallet, session) do
    wallet =
      if wallet.planTier == "free" do
        wallet = %{wallet | warmupSecondsUsedToday: wallet.warmupSecondsUsedToday + step_sec}
        Db.save_wallet_to_store(wallet)
        wallet
      else
        wallet
      end

    session =
      if session do
        session =
          session
          |> Map.put(:mode, "warm_up")
          |> Map.put(:durationSeconds, session.durationSeconds + step_sec)

        Db.upsert_copilot_session(session)
      end

    warmup_limit =
      if wallet.planTier == "free", do: Env.copilot_free_warmup_daily_seconds(), else: nil

    warmup_remaining =
      if warmup_limit != nil, do: max(0, warmup_limit - wallet.warmupSecondsUsedToday), else: nil

    exhausted = warmup_remaining != nil and warmup_remaining <= 0

    session =
      if exhausted && session do
        session =
          session
          |> Map.put(:status, "exhausted")
          |> Map.put(:endedAt, Time.now_iso())

        Db.upsert_copilot_session(session)
      end

    %{
      ok: not exhausted,
      exhausted: exhausted,
      code: if(exhausted, do: "WARMUP_QUOTA_EXHAUSTED", else: nil),
      session: session,
      wallet: wallet,
      dewMinutesRemaining: Float.round(wallet.dewBalanceSeconds / 60, 2),
      warmupSecondsRemaining: warmup_remaining,
      freeTrialRemainingSeconds:
        max(0, Env.copilot_free_trial_seconds() - wallet.trialSecondsUsed)
    }
  end

  defp meter_paid(step_sec, wallet, session, mode, params) do
    rate = Utils.get_dew_rate_per_minute(mode)
    dew_sec_cost = max(1, round(step_sec * rate))
    dew_delta = Float.round(dew_sec_cost / 60, 4)

    {wallet, exhausted, code} =
      cond do
        wallet.dewBalanceSeconds > 0 ->
          water_remaining_seconds = Wallet.water_seconds_remaining(wallet)

          spend = Dew.spend_wallet_dew(params.userId, dew_delta, water_remaining_seconds / 60)

          wallet =
            Map.put(
              wallet,
              :waterSecondsUsedToday,
              (wallet.waterSecondsUsedToday || 0) + round(spend.waterUsed * 60)
            )

          wallet =
            Map.put(
              wallet,
              :dewBalanceSeconds,
              Wallet.effective_dew_seconds(
                wallet,
                round(spend.balance.paidDew * 60),
                round(spend.balance.seasonalDew * 60)
              )
            )

          Db.save_wallet_to_store(wallet)

          exhausted = wallet.dewBalanceSeconds <= 0

          code =
            cond do
              not exhausted ->
                nil

              Wallet.water_seconds_remaining(wallet) <= 0 and spend.balance.seasonalDew > 0 ->
                "WATER_DAILY_LIMIT"

              true ->
                "INSUFFICIENT_DEW"
            end

          {wallet, exhausted, code}

        wallet.planTier == "free" ->
          trial_limit = Env.copilot_free_trial_seconds()
          trial_seconds = wallet.trialSecondsUsed + step_sec

          {trial_seconds, cooldown_until, exhausted} =
            if trial_seconds >= trial_limit do
              cooldown =
                DateTime.utc_now()
                |> DateTime.add(Types.trial_cooldown_ms(), :millisecond)
                |> Time.to_js_iso()

              {trial_limit, cooldown, true}
            else
              {trial_seconds, wallet[:trialCooldownUntil], false}
            end

          wallet =
            wallet
            |> Map.put(:trialSecondsUsed, trial_seconds)
            |> Map.put(:trialCooldownUntil, cooldown_until)

          Db.save_wallet_to_store(wallet)

          if wallet[:deviceHash] do
            Trials.save_device_trial_record(%{
              deviceHash: wallet.deviceHash,
              firstUserId: params.userId,
              trialSecondsUsed: wallet.trialSecondsUsed,
              cooldownUntil: wallet.trialCooldownUntil
            })
          end

          {wallet, exhausted, if(exhausted, do: "FREE_TRIAL_COOLDOWN", else: nil)}

        true ->
          {wallet, true, "INSUFFICIENT_DEW"}
      end

    session =
      if session do
        session =
          session
          |> Map.put(:mode, mode)
          |> Map.put(:durationSeconds, session.durationSeconds + step_sec)
          |> Map.put(:dewDeducted, Float.round((session.dewDeducted || 0) + dew_delta, 4))
          |> then(fn s ->
            if exhausted,
              do: s |> Map.put(:status, "exhausted") |> Map.put(:endedAt, Time.now_iso()),
              else: s
          end)

        Db.upsert_copilot_session(session)
      end

    %{
      ok: not exhausted,
      exhausted: exhausted,
      code: code,
      session: session,
      wallet: wallet,
      dewMinutesRemaining: Float.round(wallet.dewBalanceSeconds / 60, 2),
      waterDailyLimitSeconds: Wallet.water_daily_limit_seconds(wallet.planTier),
      waterSecondsRemaining: Wallet.water_seconds_remaining(wallet),
      warmupSecondsRemaining: warmup_remaining(wallet),
      freeTrialRemainingSeconds:
        max(0, Env.copilot_free_trial_seconds() - wallet.trialSecondsUsed)
    }
  end

  defp warmup_remaining(wallet) do
    if wallet.planTier == "free" do
      max(0, Env.copilot_free_warmup_daily_seconds() - wallet.warmupSecondsUsedToday)
    else
      nil
    end
  end

  defp create_session(params, wallet) do
    Db.upsert_copilot_session(%{
      id: "cop_#{:crypto.strong_rand_bytes(8) |> Base.encode16(case: :lower)}",
      userId: params.userId,
      mode: params.mode,
      targetApp: params.targetApp,
      cvContextSummary: String.slice(to_string(params[:cvContextSummary] || ""), 0, 1200),
      durationSeconds: 0,
      dewDeducted: 0,
      status: "active",
      deviceHash: wallet[:deviceHash],
      createdAt: Time.now_iso()
    })
  end

  defp to_number(value) when is_number(value), do: value

  defp to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 0
    end
  end

  defp to_number(_), do: 0
end
