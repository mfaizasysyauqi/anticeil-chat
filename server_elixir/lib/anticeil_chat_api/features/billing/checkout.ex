defmodule AnticeilChatApi.Features.Billing.Checkout do
  alias AnticeilChatApi.Core.Users
  alias AnticeilChatApi.Features.Billing.{Plans, Shop}
  alias AnticeilChatApi.Features.Family.Safeguards

  def resolve_billing_user_id(principal_user_id) do
    if principal_user_id in [nil, "", "default-user", "me"], do: "", else: principal_user_id
  end

  def resolve_order_pricing_and_meta(principal_user_id, body) do
    current_user_id = resolve_billing_user_id(principal_user_id)

    if current_user_id == "" do
      raise "AUTHENTICATION_REQUIRED: Silakan login terlebih dahulu."
    end

    plan = body["plan"]
    cycle = body["cycle"]
    is_gift = body["isGift"]
    gift_type = body["giftType"]
    type = body["type"]
    count = body["count"]
    is_shop = body["isShop"]
    item_id = body["itemId"]
    item_name = body["itemName"]
    colony_id = body["colonyId"]

    billing_cycle = if cycle == "year", do: "year", else: "month"

    is_gift_order =
      is_gift == true or gift_type not in [nil, ""] or
        (is_binary(plan) and String.starts_with?(plan, "gift_"))

    is_boost_order = body["isBoost"] == true or type == "colony_boost" or plan == "colony_boost"
    is_shop_order = is_shop == true or item_id not in [nil, ""]

    {plan_id, gross_amount, final_item_name} =
      cond do
        is_gift_order ->
          gift_key = (gift_type || plan || "") |> to_string() |> String.downcase()

          cond do
            gift_key in ["royal", "royal_enterprise", "gift_royal"] ->
              {"royal_enterprise", 499_000, "Hadiah Anticeil: Royal Enterprise (1 Bulan)"}

            gift_key in ["nectar_basic", "pollen", "pollen_1m", "gift_pollen"] ->
              {"nectar_basic", 29_000, "Hadiah Anticeil: Pollen Tier (1 Bulan)"}

            gift_key in ["boost_1m", "gift_boost"] ->
              {"boost_1m", 65_000, "Hadiah Anticeil: 2x Colony Boost (1 Bulan)"}

            gift_key in ["nectar_1y", "gift_nectar_1y"] ->
              {"nectar_1y", 850_000, "Hadiah Anticeil: Nectar VIP (1 Tahun)"}

            true ->
              {"nectar_boost", 85_000, "Hadiah Anticeil: Nectar VIP (1 Bulan)"}
          end

        is_boost_order ->
          parsed_count = to_integer(count || 1)

          if parsed_count < 1 or parsed_count > 100 do
            raise "INVALID_BOOST_COUNT: Jumlah Colony Boost harus bilangan bulat antara 1 dan 100."
          end

          unit_price =
            if parsed_count >= 5,
              do: 30_000,
              else: if(parsed_count >= 3, do: 33_000, else: 35_000)

          {"colony_boost", unit_price * parsed_count,
           "Anticeil: #{parsed_count}x Colony Boost Slot"}

        is_shop_order ->
          resolved_item = Shop.resolve_shop_item_by_id(item_id)

          cond do
            is_nil(resolved_item) ->
              raise "SHOP_ITEM_NOT_FOUND: Item Shop tidak ditemukan di database."

            Shop.is_dew_only_shop_item(resolved_item) ->
              raise "DEW_ONLY_ITEM: Item Toko Dew eksklusif hanya dapat dibeli menggunakan saldo Dew."

            true ->
              price = round(get_field(resolved_item, :priceIdr, 0))

              if price <= 0 do
                raise "INVALID_SHOP_PRICE: Harga IDR item tidak valid."
              end

              {"shop_#{get_field(resolved_item, :id)}", price,
               get_field(resolved_item, :name) || item_name ||
                 "Item Shop ##{get_field(resolved_item, :id)}"}
          end

        true ->
          plan_meta = Plans.get_subscription_plan_meta(to_string(plan || "nectar_boost"))
          plan_id = if plan_meta.planId == "free", do: "nectar_boost", else: plan_meta.planId
          resolved_meta = Plans.subscription_plans()[plan_id]

          gross =
            if billing_cycle == "year",
              do: resolved_meta.yearlyPriceIdr,
              else: resolved_meta.monthlyPriceIdr

          name =
            case plan_id do
              "royal_enterprise" ->
                "Anticeil Royal Enterprise #{if billing_cycle == "year", do: "Yearly", else: "Monthly"} Subscription"

              "nectar_basic" ->
                "Anticeil Pollen #{if billing_cycle == "year", do: "Yearly", else: "Monthly"} Subscription"

              _ ->
                "Anticeil Nectar VIP #{if billing_cycle == "year", do: "Yearly", else: "Monthly"} Subscription"
            end

          {plan_id, gross, name}
      end

    order_id =
      cond do
        is_gift_order ->
          suffix =
            case plan_id do
              "royal_enterprise" -> "ROY"
              "nectar_basic" -> "POL"
              "boost_1m" -> "BST"
              "nectar_1y" -> "YEA"
              _ -> "NEC"
            end

          "AC-GFT-#{suffix}-#{System.system_time(:millisecond)}"

        is_boost_order ->
          "AC-BST-#{count || 1}-#{System.system_time(:millisecond)}"

        is_shop_order ->
          "AC-SHP-#{System.system_time(:millisecond)}"

        true ->
          suffix =
            case plan_id do
              "royal_enterprise" -> "ROY"
              "nectar_basic" -> "POL"
              _ -> "NEC"
            end

          "AC-SUB-#{suffix}-#{System.system_time(:millisecond)}"
      end

    is_subscription_order = not is_shop_order and not is_gift_order and not is_boost_order

    cap_check =
      Safeguards.check_family_spending_cap(current_user_id, gross_amount,
        is_subscription: is_subscription_order
      )

    if not cap_check.allowed do
      raise "FAMILY_SPENDING_CAP_EXCEEDED: #{cap_check[:message]}"
    end

    profile = Users.get_db_user_profile(current_user_id)

    %{
      currentUserId: current_user_id,
      userName: (profile && profile.name) || "Anticeil User",
      userEmail: (profile && profile.email) || "anticeil.user@gmail.com",
      orderId: order_id,
      planId: plan_id,
      cycle: billing_cycle,
      grossAmount: gross_amount,
      itemName: final_item_name,
      isGiftOrder: is_gift_order,
      isBoostOrder: is_boost_order,
      isShopOrder: is_shop_order,
      itemId: item_id,
      count: if(to_integer(count) in 1..100, do: to_integer(count), else: 1),
      colonyId: colony_id
    }
  end

  defp get_field(map, key, default \\ nil)

  defp get_field(map, key, default) when is_map(map) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> default
    end
  end

  defp get_field(_, _, default), do: default

  defp to_integer(nil), do: 1
  defp to_integer(value) when is_integer(value), do: value
  defp to_integer(value) when is_float(value), do: trunc(value)

  defp to_integer(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 1
    end
  end

  defp to_integer(_), do: 1
end
