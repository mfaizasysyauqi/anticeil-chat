defmodule Anticeil.Features.Billing.Fulfillment do
  alias Anticeil.Core.{Db, Kv, Time}
  alias Anticeil.Features.Billing.{Dew, Plans, Shop, Tables, Transactions}
  alias Anticeil.Features.Community.Boost.Schedule
  alias Anticeil.Features.Family.Safeguards
  alias Anticeil.Features.Media.Retention.Attachments

  def fulfill_billing_order(opts) do
    :global.trans({{:billing_order, opts.orderId}, self()}, fn ->
      do_fulfill_billing_order(opts)
    end)
  end

  defp do_fulfill_billing_order(opts) do
    Tables.ensure_billing_tables()

    Transactions.update_billing_transaction_status(%{
      orderId: opts.orderId,
      targetUserId: opts.targetUserId,
      status: "settlement",
      paymentType: opts[:paymentType],
      gateway: opts[:gateway]
    })

    cond do
      opts[:isGift] == true -> fulfill_gift(opts)
      opts[:isShop] == true -> fulfill_shop(opts)
      opts[:isBoost] == true or opts.planId == "colony_boost" -> fulfill_boost(opts)
      true -> fulfill_subscription(opts)
    end
  end

  defp fulfill_gift(opts) do
    existing_db =
      case Db.query("SELECT * FROM anticeil_gifts WHERE order_id = $1 LIMIT 1", [opts.orderId]) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    existing_kv =
      if is_nil(existing_db) do
        case Kv.get("billing_gifts", []) do
          list when is_list(list) ->
            Enum.find(list, &(is_map(&1) and &1["orderId"] == opts.orderId))

          _ ->
            nil
        end
      end

    if existing_db || existing_kv do
      gift = existing_db || existing_kv

      %{
        success: true,
        status: "settlement",
        isGift: true,
        code: gift["code"],
        gift: gift,
        message: "Hadiah berhasil diverifikasi!"
      }
    else
      prefix =
        case opts.planId do
          "royal_enterprise" -> "ROYAL"
          "nectar_basic" -> "POLLEN"
          "boost_1m" -> "BOOST"
          _ -> "NECTAR"
        end

      rand1 = random_upper(4)
      rand2 = random_upper(4)
      code = "#{prefix}-#{rand1}-#{rand2}"
      gift_id = "gift-#{System.system_time(:millisecond)}-#{rand1}"

      gift_title =
        opts[:itemDesc] ||
          case opts.planId do
            "royal_enterprise" -> "Hadiah Royal (1 Bulan)"
            "nectar_basic" -> "Hadiah Pollen (1 Bulan)"
            "boost_1m" -> "Hadiah 2x Colony Boost"
            "nectar_1y" -> "Hadiah Nectar (1 Tahun)"
            _ -> "Hadiah Nectar (1 Bulan)"
          end

      created_at = Time.now_iso()

      gift_record = %{
        "id" => gift_id,
        "senderUserId" => opts.targetUserId,
        "code" => code,
        "type" => opts.planId,
        "title" => gift_title,
        "orderId" => opts.orderId,
        "redeemed" => false,
        "createdAt" => created_at
      }

      case Db.query(
             """
             INSERT INTO anticeil_gifts (id, sender_user_id, code, type, title, order_id, redeemed, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, FALSE, NOW(), NOW())
             """,
             [gift_id, opts.targetUserId, code, opts.planId, gift_title, opts.orderId]
           ) do
        {:ok, _} ->
          :ok

        _ ->
          kv_gifts = Kv.get("billing_gifts", [])
          kv_gifts = if is_list(kv_gifts), do: kv_gifts, else: []
          Kv.set("billing_gifts", [gift_record | Enum.reject(kv_gifts, &(&1["id"] == gift_id))])
      end

      Safeguards.notify_guardians_of_teen_purchase(
        opts.targetUserId,
        gift_title,
        "Hadiah (#{opts.planId})"
      )

      %{
        success: true,
        status: "settlement",
        isGift: true,
        code: code,
        gift: gift_record,
        message: "Hadiah berhasil dibeli! Kode voucher telah siap dibagikan."
      }
    end
  end

  defp fulfill_shop(opts) do
    resolved_item_id =
      opts[:itemId] ||
        if(is_binary(opts.planId) and String.starts_with?(opts.planId, "shop_"),
          do: String.replace_prefix(opts.planId, "shop_", ""),
          else: nil
        )

    shop_grant =
      Shop.credit_shop_item_purchase(%{
        targetUserId: opts.targetUserId,
        itemId: resolved_item_id,
        orderId: opts.orderId,
        gateway: opts[:gateway]
      })

    item = shop_grant[:item]

    price_label =
      if is_map(item) and item["priceIdr"] do
        "Rp #{Anticeil.Features.Family.Utils.format_number_id(item["priceIdr"])}"
      else
        "Toko Anticeil"
      end

    Safeguards.notify_guardians_of_teen_purchase(
      opts.targetUserId,
      (is_map(item) && item["name"]) || opts[:itemDesc] || "Item Shop",
      price_label
    )

    %{
      success: true,
      status: "settlement",
      isShop: true,
      itemId: resolved_item_id,
      item: item || nil,
      message:
        if(is_map(item),
          do: "Pembelian #{item["name"]} berhasil diverifikasi!",
          else: "Item berhasil dibeli!"
        )
    }
  end

  defp fulfill_boost(opts) do
    qty = max(1, to_int(opts[:count], 1))
    idempotency_key = "boost_credited_#{opts.orderId}"
    already_credited = Kv.get(idempotency_key, nil)

    {boost_slots, _} =
      if is_map(already_credited) do
        {already_credited["boostSlots"], already_credited}
      else
        sub_key = "user_subscription_#{opts.targetUserId}"

        existing_sub =
          Kv.get(sub_key, Map.merge(Plans.subscription_plans()["free"], %{status: "none"}))

        initial_slots = (existing_sub["boostSlots"] || existing_sub[:boostSlots] || 0) + qty

        boost_slots =
          case Db.query(
                 """
                 INSERT INTO anticeil_user_subscriptions (user_id, plan_id, plan_name, status, boost_slots, updated_at)
                 VALUES ($1, 'free', 'Anticeil Free Tier', 'none', $2, NOW())
                 ON CONFLICT (user_id) DO UPDATE SET
                   boost_slots = COALESCE(anticeil_user_subscriptions.boost_slots, 0) + $2,
                   updated_at = NOW()
                 RETURNING boost_slots
                 """,
                 [opts.targetUserId, qty]
               ) do
            {:ok, [row | _]} ->
              if is_number(row["boost_slots"]), do: row["boost_slots"], else: initial_slots

            _ ->
              initial_slots
          end

        Kv.set(sub_key, stringify(existing_sub) |> Map.put("boostSlots", boost_slots))

        Kv.set(idempotency_key, %{
          "boostSlots" => boost_slots,
          "qty" => qty,
          "creditedAt" => Time.now_iso()
        })

        {boost_slots, nil}
      end

    %{
      success: true,
      status: "settlement",
      boostSlots: boost_slots,
      message: "Berhasil menambahkan #{qty} Colony Boost!"
    }
  end

  defp fulfill_subscription(opts) do
    plan_meta = Plans.get_subscription_plan_meta(opts.planId)
    resolved_plan_id = if plan_meta.planId == "free", do: "nectar_boost", else: plan_meta.planId
    resolved_meta = Plans.subscription_plans()[resolved_plan_id]

    cycle =
      if opts[:cycle] == "year" or opts.planId == "nectar_1y" or
           String.contains?(String.downcase(to_string(opts[:itemDesc] || "")), "yearly"),
         do: "year",
         else: "month"

    renew_dt =
      Schedule.add_calendar_months_utc(DateTime.utc_now(), if(cycle == "year", do: 12, else: 1))

    renew_iso = Time.to_js_iso(renew_dt)

    {boost_slots, db_ok} =
      case Db.query(
             "SELECT boost_slots, plan_id, status, renews_at FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1",
             [
               opts.targetUserId
             ]
           ) do
        {:ok, rows} ->
          existing = List.first(rows)

          prev_slots =
            existing |> then(&(&1 && to_int(&1["boost_slots"], 0))) |> Kernel.||(0)

          boost_slots = max(prev_slots, resolved_meta.boostSlots)

          keep_existing =
            is_map(existing) and
              existing["status"] in ["active", "canceled"] and
              plan_tier_rank(existing["plan_id"]) > plan_tier_rank(resolved_plan_id)

          result =
            if keep_existing do
              Db.query(
                """
                UPDATE anticeil_user_subscriptions
                SET boost_slots = $2,
                    renews_at = GREATEST(COALESCE(renews_at, NOW()), $3),
                    updated_at = NOW()
                WHERE user_id = $1
                """,
                [opts.targetUserId, boost_slots, renew_dt]
              )
            else
              Db.query(
                """
                INSERT INTO anticeil_user_subscriptions (user_id, plan_id, plan_name, status, boost_slots, billing_cycle, cancel_at_period_end, canceled_at, renews_at, updated_at)
                VALUES ($1, $2, $3, 'active', $4, $5, FALSE, NULL, $6, NOW())
                ON CONFLICT (user_id) DO UPDATE SET
                  plan_id = $2,
                  plan_name = $3,
                  status = 'active',
                  boost_slots = $4,
                  billing_cycle = $5,
                  cancel_at_period_end = FALSE,
                  canceled_at = NULL,
                  renews_at = $6,
                  updated_at = NOW()
                """,
                [
                  opts.targetUserId,
                  resolved_plan_id,
                  resolved_meta.planName,
                  boost_slots,
                  cycle,
                  renew_dt
                ]
              )
            end

          case result do
            {:ok, _} ->
              Attachments.sync_media_pause_states(%{userId: opts.targetUserId})
              {boost_slots, true}

            _ ->
              {boost_slots, false}
          end

        _ ->
          {resolved_meta.boostSlots, false}
      end

    if not db_ok do
      Kv.set("user_subscription_#{opts.targetUserId}", %{
        "planId" => resolved_plan_id,
        "planName" => resolved_meta.planName,
        "status" => "active",
        "billingCycle" => cycle,
        "cancelAtPeriodEnd" => false,
        "boostSlots" => boost_slots,
        "renewsAt" => renew_iso,
        "perks" => resolved_meta.perks
      })
    end

    dew_credit =
      Dew.credit_subscription_dew_bonus(opts.targetUserId, resolved_plan_id, opts.orderId)

    %{
      success: true,
      status: "settlement",
      plan: resolved_plan_id,
      planName: resolved_meta.planName,
      boostSlots: boost_slots,
      renewsAt: renew_iso,
      dewGranted: dew_credit.dewGranted,
      newBalance: dew_credit[:newBalance],
      message:
        if(dew_credit.dewGranted > 0,
          do: "Langganan berhasil diaktifkan (+#{dew_credit.dewGranted} Bonus Dew)!",
          else: "Langganan berhasil diaktifkan!"
        )
    }
  end

  defp random_upper(length) do
    alphabet = ~c"ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

    for _ <- 1..length, into: "" do
      <<Enum.at(alphabet, :rand.uniform(length(alphabet)) - 1)>>
    end
  end

  defp to_int(value, _default) when is_integer(value), do: value
  defp to_int(value, _default) when is_float(value), do: trunc(value)

  defp to_int(value, default) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> default
    end
  end

  defp to_int(_, default), do: default

  defp plan_tier_rank(plan_id) do
    case to_string(plan_id || "") do
      "royal_enterprise" -> 3
      "nectar_boost" -> 2
      "nectar_1y" -> 2
      "nectar_basic" -> 1
      _ -> 0
    end
  end

  defp stringify(map) when is_map(map) do
    Map.new(map, fn {key, value} -> {to_string(key), value} end)
  end

  defp stringify(_), do: %{}
end
