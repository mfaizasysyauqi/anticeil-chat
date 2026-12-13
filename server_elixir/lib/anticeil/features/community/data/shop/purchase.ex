defmodule Anticeil.Features.Community.Shop.Purchase do
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Billing.{Dew, Shop}
  alias Anticeil.Features.Community.Shop.{Catalog, Fields}

  def purchase_shop_item(caller_id, body) do
    if caller_id in [nil, "", "default-user", "anonymous"] do
      {:error, 401,
       %{success: false, message: "Harap masuk terlebih dahulu untuk membeli item Shop."}}
    else
      item_id = body["itemId"]
      currency = (body["currency"] || "dew") |> to_string() |> String.downcase()
      order_id = body["orderId"]

      stored_items = Catalog.get_or_seed_shop_items()

      target_item =
        Enum.find(stored_items, &(is_map(&1) and (&1["id"] || &1[:id]) == item_id)) ||
          Shop.builtin_shop_catalog()[item_id]

      if is_nil(target_item) do
        {:error, 404, %{success: false, message: "Item tidak ditemukan di Shop."}}
      else
        is_dew_only = Shop.is_dew_only_shop_item(target_item)
        inventory_key = "community_shop_inventory_#{caller_id}"
        inventory = Kv.get(inventory_key, [])
        inventory = if is_list(inventory), do: inventory, else: []

        cond do
          is_dew_only and currency == "idr" ->
            {:error, 400,
             %{
               success: false,
               message: "Item ini eksklusif Toko Dew dan hanya bisa dibeli menggunakan Dew."
             }}

          not is_dew_only and currency in ["dew", "orbs"] ->
            {:error, 400,
             %{
               success: false,
               message: "Item ini hanya dapat dibeli menggunakan uang asli (IDR)."
             }}

          Enum.any?(inventory, &(is_map(&1) and (&1["id"] || &1[:id]) == item_id)) ->
            existing = Enum.find(inventory, &(is_map(&1) and (&1["id"] || &1[:id]) == item_id))

            {:ok,
             %{
               success: true,
               message: "Item sudah dimiliki di inventaris Anda.",
               item: existing,
               alreadyOwned: true
             }}

          currency == "idr" ->
            purchase_with_idr(caller_id, item_id, target_item, inventory, inventory_key, order_id)

          true ->
            purchase_with_dew(caller_id, item_id, target_item, inventory_key)
        end
      end
    end
  end

  def resolve_bundle_contents(target_item) do
    target_item
    |> Fields.get_item(:bundleItems)
    |> List.wrap()
    |> Enum.map(&Shop.resolve_shop_item_by_id/1)
    |> Enum.reject(&is_nil/1)
    |> Enum.map(&stringify_item/1)
  end

  defp purchase_with_idr(caller_id, item_id, target_item, inventory, inventory_key, order_id) do
    price_idr = Fields.to_number(Fields.get_item(target_item, :priceIdr))

    case has_settled_shop_order(caller_id, item_id, order_id) do
      nil ->
        cap =
          Anticeil.Features.Family.Safeguards.check_family_spending_cap(
            caller_id,
            price_idr,
            is_subscription: false
          )

        if not cap.allowed do
          {:error, 403,
           %{success: false, error: "FAMILY_SPENDING_CAP_EXCEEDED", message: cap[:message]}}
        else
          {:error, 402,
           %{
             success: false,
             error: "PAYMENT_VERIFICATION_REQUIRED",
             message:
               "Pembayaran IDR memerlukan transaksi Midtrans yang sudah terverifikasi lunas."
           }}
        end

      settled_tx ->
        purchased =
          target_item
          |> stringify_item()
          |> Map.put("purchasedAt", Anticeil.Core.Time.now_iso())
          |> Map.put(
            "transactionId",
            settled_tx["id"] || "tx_#{System.system_time(:millisecond)}"
          )
          |> Map.put("paymentGateway", settled_tx["gateway"] || "midtrans")

        Kv.set(inventory_key, inventory ++ [purchased])

        Anticeil.Features.Family.Safeguards.notify_guardians_of_teen_purchase(
          caller_id,
          Fields.get_item(target_item, :name),
          "Rp #{Anticeil.Features.Family.Utils.format_number_id(price_idr)}"
        )

        {:ok,
         %{
           success: true,
           message: "Berhasil membeli #{Fields.get_item(target_item, :name)}! 🎉",
           item: purchased
         }}
    end
  end

  defp purchase_with_dew(caller_id, item_id, target_item, inventory_key) do
    :global.trans({{:user_economy, caller_id}, self()}, fn ->
      cost =
        Fields.to_number(
          Fields.get_item(target_item, :priceDew) || Fields.get_item(target_item, :priceOrbs)
        )

      if cost <= 0 do
        {:error, 400, %{success: false, message: "Harga Dew item tidak valid."}}
      else
        fresh_inventory = Kv.get(inventory_key, [])
        fresh_inventory = if is_list(fresh_inventory), do: fresh_inventory, else: []

        case Enum.find(fresh_inventory, &(is_map(&1) and (&1["id"] || &1[:id]) == item_id)) do
          nil ->
            paid_only = Fields.get_item(target_item, :paidOnly) == true

            spend =
              if paid_only do
                result = Dew.spend_paid_dew(caller_id, cost)

                %{
                  ok: result.ok,
                  balance: result.balance,
                  seasonalUsed: 0,
                  paidUsed: if(result.ok, do: cost, else: 0),
                  seasonalDewOnly: result[:seasonalDewOnly]
                }
              else
                result = Dew.spend_shop_dew(caller_id, cost)
                Map.put(result, :seasonalDewOnly, false)
              end

            if not spend.ok do
              {:ok,
               %{
                 success: false,
                 error:
                   if(spend[:seasonalDewOnly], do: "PAID_DEW_REQUIRED", else: "INSUFFICIENT_DEW"),
                 message:
                   cond do
                     paid_only and spend[:seasonalDewOnly] ->
                       "Item Kolektor ini khusus Dew Permanen (#{spend.balance.paidDew} Dew tersedia, butuh #{cost} Dew). Dew Musiman dari Misi hanya untuk item reguler."

                     paid_only ->
                       "Saldo Dew Permanen Anda belum cukup (#{spend.balance.paidDew} / #{cost} Dew). Top Up Dew untuk membukanya."

                     true ->
                       "Saldo Dew Anda tidak mencukupi untuk item ini."
                   end
               }}
            else
              purchased_at = Anticeil.Core.Time.now_iso()
              owned_ids = owned_item_ids(fresh_inventory)

              purchased =
                target_item
                |> stringify_item()
                |> Map.put("purchasedAt", purchased_at)
                |> Map.put(
                  "transactionId",
                  "dew_#{System.system_time(:millisecond)}_#{Fields.random_suffix()}"
                )

              bundle_items =
                resolve_bundle_contents(target_item)
                |> Enum.reject(&MapSet.member?(owned_ids, &1["id"]))
                |> Enum.map(&Map.put(&1, "purchasedAt", purchased_at))

              Kv.set(inventory_key, fresh_inventory ++ [purchased] ++ bundle_items)

              Anticeil.Features.Family.Safeguards.notify_guardians_of_teen_purchase(
                caller_id,
                Fields.get_item(target_item, :name),
                "#{cost} Dew"
              )

              {:ok,
               %{
                 success: true,
                 message: "Berhasil membeli #{Fields.get_item(target_item, :name)}! 🎉",
                 item: purchased,
                 newBalance: spend.balance,
                 breakdown: %{
                   seasonalUsed: if(paid_only, do: 0, else: spend.seasonalUsed),
                   paidUsed: if(paid_only, do: cost, else: spend.paidUsed)
                 }
               }}
            end

          existing ->
            {:ok,
             %{
               success: true,
               message: "Item sudah dimiliki di inventaris Anda.",
               item: existing,
               alreadyOwned: true
             }}
        end
      end
    end)
  end

  defp has_settled_shop_order(user_id, item_id, order_id) do
    expected_plan_id = "shop_#{item_id}"

    from_db =
      case Anticeil.Core.Db.query(
             """
             SELECT id, gateway, payment_type FROM anticeil_billing_transactions
             WHERE user_id = $1 AND status = 'settlement' AND (plan_id = $2 OR ($3 <> '' AND id = $3))
             LIMIT 1
             """,
             [user_id, expected_plan_id, String.trim(to_string(order_id || ""))]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    from_db ||
      case Kv.get("billing_transactions_#{user_id}", []) do
        list when is_list(list) ->
          Enum.find(list, fn t ->
            is_map(t) and t["status"] == "settlement" and
              (t["planId"] == expected_plan_id or
                 (order_id not in [nil, ""] and t["id"] == order_id))
          end)

        _ ->
          nil
      end
  end

  defp owned_item_ids(inventory) do
    MapSet.new(inventory, fn item ->
      if is_map(item), do: item["id"] || item[:id], else: nil
    end)
  end

  defp stringify_item(item) when is_map(item) do
    Map.new(item, fn {key, value} -> {to_string(key), value} end)
  end
end
