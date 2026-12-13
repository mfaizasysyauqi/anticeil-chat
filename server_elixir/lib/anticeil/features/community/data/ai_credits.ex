defmodule Anticeil.Features.Community.AiCredits do
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Billing.{Dew, Plans}

  def today_key, do: Date.utc_today() |> Date.to_iso8601()

  def consume_ai_credits(params) do
    user_id = params.userId
    amount = params.amount
    using_own_api_key = params[:usingOwnApiKey] == true
    today = today_key()
    plan = Plans.get_effective_user_plan(user_id)

    :global.trans({{:ai_credits, user_id}, self()}, fn ->
      do_consume(
        user_id,
        amount,
        plan,
        using_own_api_key,
        today
      )
    end)
  end

  defp do_consume(
         user_id,
         amount,
         plan,
         using_own_api_key,
         today
       ) do
    max_daily_credits = Plans.get_daily_ai_credits_limit_for_plan(plan)
    saved = Kv.get("ai_credits_#{user_id}", %{"dateKey" => today, "used" => 0})
    saved = if is_map(saved), do: saved, else: %{}
    prev_used = if saved["dateKey"] == today, do: to_int(saved["used"]), else: 0

    if prev_used + amount > max_daily_credits do
      if using_own_api_key do
        bal = Dew.load_user_dew_balance(user_id)

        {:ok,
         %{
           success: true,
           plan: plan,
           dateKey: today,
           usedToday: prev_used,
           maxDailyCredits: max_daily_credits,
           remainingCredits: 0,
           isUnlimited: false,
           proModelsUnlocked: false,
           paidWithDew: false,
           dewSpent: 0,
           dewBalance: bal.paidDew,
           seasonalDew: bal.seasonalDew,
           totalDew: bal.dew,
           seasonKey: bal.seasonKey,
           seasonLabel: bal.seasonLabel,
           seasonEndsAt: bal.seasonEndsAt
         }}
      else
        dew_res = Dew.spend_paid_dew(user_id, amount)

        if not dew_res.ok do
          {:error, 402,
           %{
             error: "AI_CREDITS_EXHAUSTED",
             message:
               if(dew_res.seasonalDewOnly,
                 do:
                   "Kredit AI harian habis. Dew Musiman dari Misi hanya untuk Toko Dew – isi Dew Permanen atau upgrade paket untuk melanjutkan.",
                 else:
                   "Kredit AI harian dan saldo Dew Permanen Anda tidak mencukupi. Isi saldo Dew atau upgrade paket untuk melanjutkan."
               ),
             usedToday: prev_used,
             maxDailyCredits: max_daily_credits,
             remainingCredits: 0,
             isUnlimited: false,
             proModelsUnlocked: false,
             dewBalance: dew_res.balance.paidDew,
             seasonalDew: dew_res.balance.seasonalDew,
             seasonalDewOnly: dew_res[:seasonalDewOnly]
           }}
        else
          {:ok,
           %{
             success: true,
             plan: plan,
             dateKey: today,
             usedToday: prev_used,
             maxDailyCredits: max_daily_credits,
             remainingCredits: 0,
             isUnlimited: false,
             proModelsUnlocked: false,
             paidWithDew: true,
             dewSpent: amount,
             dewBalance: dew_res.balance.paidDew,
             seasonalDew: dew_res.balance.seasonalDew,
             totalDew: dew_res.balance.dew,
             seasonKey: dew_res.balance.seasonKey,
             seasonLabel: dew_res.balance.seasonLabel,
             seasonEndsAt: dew_res.balance.seasonEndsAt
           }}
        end
      end
    else
      next_used = prev_used + amount
      Kv.set("ai_credits_#{user_id}", %{"dateKey" => today, "used" => next_used})

      bal = Dew.load_user_dew_balance(user_id)

      {:ok,
       %{
         success: true,
         plan: plan,
         dateKey: today,
         usedToday: next_used,
         maxDailyCredits: max_daily_credits,
         remainingCredits: max(0, max_daily_credits - next_used),
         isUnlimited: false,
         proModelsUnlocked: false,
         paidWithDew: false,
         dewSpent: 0,
         dewBalance: bal.paidDew,
         seasonalDew: bal.seasonalDew,
         totalDew: bal.dew,
         seasonKey: bal.seasonKey,
         seasonLabel: bal.seasonLabel,
         seasonEndsAt: bal.seasonEndsAt
       }}
    end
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
end
