defmodule Anticeil.Features.Billing.State do
  alias Anticeil.Core.{Db, Kv, Time, Users}
  alias Anticeil.Features.Billing.{Gateway, Plans, Tables}
  alias Anticeil.Features.Media.Retention.Attachments

  def load_user_credits(user_id) do
    Tables.ensure_billing_tables()

    case Db.query(
           """
           SELECT * FROM anticeil_subscription_credits
           WHERE user_id = $1
           ORDER BY CASE WHEN status = 'available' THEN 0 ELSE 1 END, created_at DESC
           """,
           [user_id]
         ) do
      {:ok, rows} ->
        Enum.map(rows, fn r ->
          %{
            id: r["id"],
            planId: r["plan_id"],
            planName: r["plan_name"],
            durationDays: to_int(r["duration_days"], 30),
            remainingDays: to_int(r["remaining_days"], 0),
            source: r["source"] || "gift",
            sourceCode: r["source_code"] || nil,
            status: r["status"] || "available",
            redeemedAt: Time.to_js_iso(r["redeemed_at"]),
            createdAt: Time.to_js_iso(r["created_at"]) || Time.now_iso()
          }
        end)

      _ ->
        case Kv.get("subscription_credits_#{user_id}", []) do
          list when is_list(list) -> Enum.map(list, &normalize_credit/1)
          _ -> []
        end
    end
  end

  def save_user_credit(user_id, credit) do
    Tables.ensure_billing_tables()

    result =
      Db.query(
        """
        INSERT INTO anticeil_subscription_credits
          (id, user_id, plan_id, plan_name, duration_days, remaining_days, source, source_code, status, redeemed_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
        ON CONFLICT (id) DO UPDATE SET
          remaining_days = $6,
          status = $9,
          redeemed_at = COALESCE($10, anticeil_subscription_credits.redeemed_at),
          updated_at = NOW()
        """,
        [
          credit.id,
          user_id,
          credit.planId,
          credit.planName,
          credit.durationDays,
          credit.remainingDays,
          credit.source,
          credit.sourceCode || nil,
          credit.status,
          to_db_time(credit[:redeemedAt])
        ]
      )

    case result do
      {:ok, _} ->
        :ok

      _ ->
        key = "subscription_credits_#{user_id}"
        current = Kv.get(key, [])
        current = if is_list(current), do: current, else: []
        next = [credit | Enum.reject(current, &(&1["id"] == credit.id))]
        Kv.set(key, next)
    end
  end

  def load_user_subscription(user_id) do
    Tables.ensure_billing_tables()
    credits = load_user_credits(user_id)
    free_plan = Plans.subscription_plans()["free"]

    {row, from_db} =
      case Db.query("SELECT * FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1", [
             user_id
           ]) do
        {:ok, [row | _]} -> {row, true}
        {:ok, []} -> {nil, true}
        _ -> {Kv.get("user_subscription_#{user_id}", nil), false}
      end

    if is_nil(row) do
      %{
        planId: free_plan.planId,
        planName: free_plan.planName,
        monthlyPriceIdr: free_plan.monthlyPriceIdr,
        yearlyPriceIdr: free_plan.yearlyPriceIdr,
        boostSlots: free_plan.boostSlots,
        dewBonus: free_plan.dewBonus,
        perks: free_plan.perks,
        status: "none",
        billingCycle: "month",
        cancelAtPeriodEnd: false,
        canceledAt: nil,
        credits: credits
      }
    else
      plan_id = fetch(row, "plan_id", "planId") || "free"
      status = fetch(row, "status", "status") || "none"
      boost_slots = to_int(fetch(row, "boost_slots", "boostSlots"), 0)
      cancel_at_period_end = truthy(fetch(row, "cancel_at_period_end", "cancelAtPeriodEnd"))
      canceled_at = fetch(row, "canceled_at", "canceledAt")
      renews_at = fetch(row, "renews_at", "renewsAt")

      billing_cycle =
        if fetch(row, "billing_cycle", "billingCycle") == "year", do: "year", else: "month"

      renews_at_iso = Time.to_js_iso(renews_at)
      now_ms = System.system_time(:millisecond)
      renew_ms = Time.parse_ms(renews_at)

      {plan_id, status, boost_slots, cancel_at_period_end, renews_at_iso} =
        if (status == "canceled" or cancel_at_period_end) and renew_ms > 0 and now_ms >= renew_ms do
          if from_db do
            Db.query(
              """
              UPDATE anticeil_user_subscriptions
              SET plan_id = 'free', plan_name = $2, status = 'none', boost_slots = 0, cancel_at_period_end = FALSE, renews_at = NULL, updated_at = NOW()
              WHERE user_id = $1
              """,
              [user_id, free_plan.planName]
            )

            Attachments.sync_media_pause_states(%{userId: user_id})
          else
            Kv.set("user_subscription_#{user_id}", %{
              "planId" => free_plan.planId,
              "planName" => free_plan.planName,
              "status" => "none",
              "billingCycle" => "month",
              "cancelAtPeriodEnd" => false,
              "canceledAt" => Time.to_js_iso(canceled_at)
            })
          end

          {"free", "none", 0, false, nil}
        else
          {plan_id, status, boost_slots, cancel_at_period_end, renews_at_iso}
        end

      meta = Plans.get_subscription_plan_meta(plan_id)

      is_entitled_paid =
        meta.planId != "free" and
          (status == "active" or (status == "canceled" and renew_ms > 0 and now_ms < renew_ms))

      eligible_for_reward_choice =
        is_entitled_paid and meta.planId in ["nectar_boost", "royal_enterprise"]

      period_key =
        if renews_at_iso do
          String.slice(renews_at_iso, 0, 10)
        else
          DateTime.utc_now() |> DateTime.to_iso8601() |> String.slice(0, 7)
        end

      reward_claim = Kv.get("nectar_reward_choice_#{user_id}", nil)

      claimed_in_current_period =
        if is_map(reward_claim) and reward_claim["periodKey"] == period_key and
             reward_claim["choiceId"] do
          reward_claim["choiceId"]
        end

      %{
        planId: meta.planId,
        planName: fetch(row, "plan_name", "planName") || meta.planName,
        status: status,
        billingCycle: billing_cycle,
        cancelAtPeriodEnd: cancel_at_period_end,
        canceledAt: Time.to_js_iso(canceled_at),
        boostSlots: boost_slots,
        perks: meta.perks,
        credits: credits,
        rewardChoice: %{
          eligible: eligible_for_reward_choice,
          claimedChoiceId: claimed_in_current_period,
          claimedAt:
            if(claimed_in_current_period,
              do: (is_map(reward_claim) && reward_claim["claimedAt"]) || nil,
              else: nil
            ),
          periodKey: period_key,
          choices: nectar_reward_choices()
        }
      }
      |> then(fn map ->
        if renews_at_iso, do: Map.put(map, :renewsAt, renews_at_iso), else: map
      end)
    end
  end

  def persist_user_subscription_state(user_id, sub) do
    Tables.ensure_billing_tables()

    result =
      Db.query(
        """
        INSERT INTO anticeil_user_subscriptions
          (user_id, plan_id, plan_name, status, boost_slots, billing_cycle, cancel_at_period_end, canceled_at, renews_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
        ON CONFLICT (user_id) DO UPDATE SET
          plan_id = $2,
          plan_name = $3,
          status = $4,
          boost_slots = $5,
          billing_cycle = $6,
          cancel_at_period_end = $7,
          canceled_at = $8,
          renews_at = $9,
          updated_at = NOW()
        """,
        [
          user_id,
          sub.planId,
          sub.planName,
          sub.status,
          sub.boostSlots,
          sub.billingCycle,
          sub.cancelAtPeriodEnd,
          to_db_time(sub[:canceledAt]),
          to_db_time(sub[:renewsAt])
        ]
      )

    case result do
      {:ok, _} ->
        Attachments.sync_media_pause_states(%{userId: user_id})
        :ok

      _ ->
        meta = Plans.get_subscription_plan_meta(sub.planId)
        Kv.set("user_subscription_#{user_id}", Map.put(sub, :perks, meta.perks))
    end
  end

  def load_user_payment_methods(user_id) do
    Tables.ensure_billing_tables()

    case Db.query(
           "SELECT * FROM anticeil_payment_methods WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC",
           [user_id]
         ) do
      {:ok, rows} ->
        Enum.map(rows, fn r ->
          %{
            id: r["id"],
            name: r["name"],
            type: r["type"] || "e-wallet",
            provider: r["provider"] || nil,
            details: r["details"],
            last4: r["last4"] || nil,
            isDefault: r["is_default"] == true,
            savedCard: r["midtrans_token_id"] not in [nil, ""],
            maskedCard: r["masked_card"] || nil,
            createdAt: Time.to_js_iso(r["created_at"]) || Time.now_iso()
          }
        end)

      _ ->
        key = "billing_payment_methods_#{user_id}"

        case Kv.get(key, []) do
          list when is_list(list) ->
            list
            |> Enum.filter(&(is_map(&1) and &1["id"] not in ["pm-qris", "pm-va"]))
            |> Enum.map(&normalize_payment_method/1)
            |> Enum.sort_by(&if(&1.isDefault, do: 0, else: 1))

          _ ->
            []
        end
    end
  end

  def default_payment_method(user_id) do
    methods = load_user_payment_methods(user_id)
    Enum.find(methods, & &1.isDefault) || List.first(methods)
  end

  def save_midtrans_card_token(user_id, %{tokenId: token_id} = attrs)
      when is_binary(token_id) and token_id != "" do
    if user_id in [nil, "", "me", "default-user", "anonymous"] do
      :ok
    else
      Tables.ensure_billing_tables()

      masked_card = to_string(attrs[:maskedCard] || "")
      last4 = if String.length(masked_card) >= 4, do: String.slice(masked_card, -4, 4), else: nil
      details = if masked_card == "", do: "Kartu tersimpan Midtrans", else: masked_card
      expires_at = attrs[:expiresAt]

      existing_id =
        case Db.query(
               "SELECT id FROM anticeil_payment_methods WHERE user_id = $1 AND midtrans_token_id = $2 LIMIT 1",
               [user_id, token_id]
             ) do
          {:ok, [row | _]} -> row["id"]
          _ -> nil
        end

      if existing_id do
        Db.query(
          "UPDATE anticeil_payment_methods SET masked_card = $3, last4 = $4, token_expired_at = ($5::text)::timestamptz, updated_at = NOW() WHERE id = $1 AND user_id = $2",
          [existing_id, user_id, masked_card, last4, expires_at]
        )
      else
        is_default = load_user_payment_methods(user_id) == []
        id = "pm_card_#{System.system_time(:millisecond)}_#{:rand.uniform(9999)}"

        Db.query(
          """
          INSERT INTO anticeil_payment_methods (id, user_id, name, type, provider, details, last4, is_default, midtrans_token_id, masked_card, token_expired_at)
          VALUES ($1, $2, 'Kartu Kredit/Debit', 'card', 'Midtrans', $3, $4, $5, $6, $3, ($7::text)::timestamptz)
          """,
          [id, user_id, details, last4, is_default, token_id, expires_at]
        )
      end

      :ok
    end
  end

  def save_midtrans_card_token(_user_id, _attrs), do: :ok

  def load_user_transactions(user_id) do
    Tables.ensure_billing_tables()
    profile = Users.get_db_user_profile(user_id)

    rows =
      case Db.query(
             """
             SELECT id, user_id, plan_id, description, amount, currency, status, payment_type, gateway, snap_token, payment_url, created_at, updated_at
             FROM anticeil_billing_transactions
             WHERE user_id = $1
             ORDER BY created_at DESC
             LIMIT 100
             """,
             [user_id]
           ) do
        {:ok, rows} ->
          rows

        _ ->
          case Kv.get("billing_transactions_#{user_id}", []) do
            list when is_list(list) -> list
            _ -> []
          end
      end

    Enum.map(rows, fn r ->
      id = to_string(fetch(r, "id", "id"))
      snap_token = fetch(r, "snap_token", "snapToken")
      payment_type = fetch(r, "payment_type", "paymentType")
      payment_url = fetch(r, "payment_url", "paymentUrl")

      payment_url =
        cond do
          payment_url not in [nil, ""] ->
            payment_url

          true ->
            nil
        end

      plan_id = to_string(fetch(r, "plan_id", "planId") || "")
      description = to_string(fetch(r, "description", "description") || "Transaksi Anticeil")
      gateway_raw = fetch(r, "gateway", "gateway")
      gateway = Gateway.resolve_gateway_name(gateway_raw, snap_token, payment_type)

      created_at = fetch(r, "created_at", "createdAt") || fetch(r, "date", "date")
      updated_at = fetch(r, "updated_at", "updatedAt") || created_at

      %{
        id: id,
        planId: plan_id,
        description: description,
        amount: to_int(fetch(r, "amount", "amount"), 0),
        currency: to_string(fetch(r, "currency", "currency") || "IDR"),
        status: fetch(r, "status", "status") || "pending",
        date: Time.to_js_iso(created_at) || Time.now_iso(),
        updatedAt: Time.to_js_iso(updated_at) || Time.now_iso(),
        paymentMethod: Gateway.format_payment_method_label(payment_type, gateway_raw),
        rawPaymentType: payment_type,
        gateway: gateway,
        category: Gateway.resolve_tx_category(plan_id, description, id),
        paymentUrl: payment_url,
        snapToken: snap_token,
        invoiceNumber: "INV-#{id |> String.replace(~r/^trx_/i, "") |> String.upcase()}",
        customerName: (profile && profile.name) || "Pengguna Anticeil",
        customerEmail: (profile && profile.email) || nil
      }
    end)
  end

  def nectar_reward_choices do
    [
      %{
        id: "extra_dew_80",
        title: "+80 Bonus Dew Ekstra",
        description:
          "Tambahan 80 Dew Permanen langsung untuk Toko Dew, Atlas Copilot, atau Atlas Agent.",
        badge: "Dew"
      },
      %{
        id: "extra_boost_1",
        title: "+1 Slot Colony Boost Gratis",
        description: "Tambahkan 1 slot Boost ekstra untuk meningkatkan level Colony.",
        badge: "Boost"
      },
      %{
        id: "gold_bee_frame",
        title: "Bingkai Profil Botanical Gold",
        description:
          "Buka bingkai profil eksklusif Botanical Filigree permanen di inventaris Anda.",
        badge: "Kosmetik"
      }
    ]
  end

  defp normalize_credit(map) do
    %{
      id: map["id"],
      planId: map["planId"],
      planName: map["planName"],
      durationDays: to_int(map["durationDays"], 30),
      remainingDays: to_int(map["remainingDays"], 0),
      source: map["source"] || "gift",
      sourceCode: map["sourceCode"] || nil,
      status: map["status"] || "available",
      redeemedAt: map["redeemedAt"] || nil,
      createdAt: map["createdAt"] || Time.now_iso()
    }
  end

  defp normalize_payment_method(map) do
    %{
      id: map["id"],
      name: map["name"],
      type: map["type"] || "e-wallet",
      provider: map["provider"] || nil,
      details: map["details"],
      last4: map["last4"] || nil,
      isDefault: map["isDefault"] == true,
      savedCard: map["savedCard"] == true,
      maskedCard: map["maskedCard"] || nil,
      createdAt: map["createdAt"] || Time.now_iso()
    }
  end

  defp fetch(map, snake_key, camel_key) when is_map(map) do
    cond do
      Map.has_key?(map, snake_key) -> map[snake_key]
      Map.has_key?(map, camel_key) -> map[camel_key]
      true -> nil
    end
  end

  defp fetch(_, _, _), do: nil

  defp truthy(value), do: value in [true, 1, "1", "true", "t"]

  defp to_int(nil, default), do: default
  defp to_int(value, _default) when is_integer(value), do: value
  defp to_int(value, _default) when is_float(value), do: trunc(value)

  defp to_int(value, default) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> default
    end
  end

  defp to_int(_, default), do: default

  defp to_db_time(nil), do: nil

  defp to_db_time(%DateTime{} = value), do: value

  defp to_db_time(value) do
    case DateTime.from_iso8601(to_string(value)) do
      {:ok, dt, _} -> dt
      _ -> nil
    end
  end
end
