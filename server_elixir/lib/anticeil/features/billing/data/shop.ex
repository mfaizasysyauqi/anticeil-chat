defmodule Anticeil.Features.Billing.Shop do
  alias Anticeil.Core.Kv

  @cosmetic_asset_version "20261207_r2"

  @builtin_ids [
    {"sleepy_kitty", "Sleepy Kitty", "avatar_decoration", true, true, 0, 200},
    {"stellar_monocle", "Astral Loupe", "avatar_decoration", true, true, 0, 260},
    {"froggy_lily", "Pond Sprout", "avatar_decoration", true, false, 0, 180},
    {"cherry_breeze", "Sakura Twigs", "avatar_decoration", true, false, 0, 180},
    {"midnight_cat_walk", "Midnight Alleys", "nameplate", true, false, 0, 160},
    {"koi_serenity", "Zen Koi Pond", "nameplate", true, false, 0, 160},
    {"cyber_hud_strip", "Telemetry Rail", "nameplate", true, false, 0, 160},
    {"gilded_botanical_frame", "Botanical Filigree", "profile_frame", true, false, 0, 140},
    {"starlight_curtain", "Prism Veil", "profile_effect", true, false, 0, 140},
    {"golden_petals_fx", "Autumn Drift", "profile_effect", true, false, 0, 140},
    {"dewlight_halo", "Dewlight Halo", "avatar_decoration", true, false, 0, 220},
    {"dewlight_plate", "Dewlight Plate", "nameplate", true, false, 0, 170},
    {"dewlight_frame", "Dewlight Frame", "profile_frame", true, false, 0, 160},
    {"dewlight_bloom", "Dewlight Bloom", "profile_effect", true, false, 0, 150},
    {"dewlight_bundle", "Dewlight Atelier Bundle", "bundle", true, false, 0, 600}
  ]

  @designed_media %{
    "dewlight_plate" => "/shop/design/dewlight_plate.svg",
    "dewlight_frame" => "/shop/design/dewlight_frame.svg",
    "dewlight_bloom" => "/shop/design/dewlight_bloom.svg",
    "dewlight_bundle" => "/shop/design/dewlight_bundle.svg"
  }

  @bundle_items %{
    "dewlight_bundle" => [
      "dewlight_halo",
      "dewlight_plate",
      "dewlight_frame",
      "dewlight_bloom"
    ]
  }

  def builtin_shop_catalog do
    Map.new(@builtin_ids, fn {id, name, category, allow_dew, paid_only, price_idr, price_dew} ->
      base = %{
        id: id,
        name: name,
        category: category,
        allowDew: allow_dew,
        paidOnly: paid_only,
        priceIdr: price_idr,
        priceDew: price_dew
      }

      base =
        case Map.get(@bundle_items, id) do
          nil -> base
          bundle_items -> Map.put(base, :bundleItems, bundle_items)
        end

      {id, Map.merge(base, item_media(id))}
    end)
  end

  defp item_media(id) do
    case Map.get(@designed_media, id) do
      nil ->
        blender_media(id)

      url ->
        %{
          animatedUrl: url,
          gifUrl: url,
          webpUrl: url,
          staticFrameSrc: url,
          staticImageUrl: url,
          previewIcon: url
        }
    end
  end

  defp blender_media(id) do
    q = "?v=#{@cosmetic_asset_version}"

    %{
      animatedUrl: "/shop/blender/#{id}.apng#{q}",
      gifUrl: "/shop/blender/#{id}.apng#{q}",
      webpUrl: "/shop/blender/#{id}.webp#{q}",
      staticFrameSrc: "/shop/blender/#{id}.png#{q}",
      staticImageUrl: "/shop/blender/#{id}.png#{q}",
      previewIcon: "/shop/blender/#{id}.png#{q}"
    }
  end

  def is_dew_only_shop_item(nil), do: false

  def is_dew_only_shop_item(item) when is_map(item) do
    get(item, :allowDew) != false and
      to_number(get(item, :priceDew) || get(item, :priceOrbs) || 0) > 0
  end

  def is_dew_only_shop_item(_), do: false

  def resolve_shop_item_by_id(item_id) do
    if item_id in [nil, ""] do
      nil
    else
      clean_id = item_id |> to_string() |> String.trim()

      if MapSet.member?(Anticeil.Features.Community.Shop.CatalogData.legacy_retired_shop_ids(), clean_id) do
        nil
      else

      stored =
        case Kv.get("community_shop_items", []) do
          list when is_list(list) -> Enum.find(list, &(is_map(&1) and &1["id"] == clean_id))
          _ -> nil
        end

      stored || builtin_shop_catalog()[clean_id] || nil
      end
    end
  end

  def credit_shop_item_purchase(opts) do
    target_user_id = opts.targetUserId
    item_id = opts.itemId
    order_id = opts.orderId
    gateway = opts[:gateway]

    if target_user_id in [nil, "", "me", "default-user", "anonymous"] or item_id in [nil, ""] do
      %{item: nil}
    else
      target_item = resolve_shop_item_by_id(item_id)

      if is_nil(target_item) do
        %{item: nil}
      else
        idempotency_key = "shop_credited_#{order_id}"
        existing_credit = Kv.get(idempotency_key, nil)
        inventory_key = "community_shop_inventory_#{target_user_id}"
        raw_inventory = Kv.get(inventory_key, [])
        inventory = if is_list(raw_inventory), do: raw_inventory, else: []

        existing_owned =
          Enum.find(inventory, fn item -> is_map(item) and item["id"] == target_item.id end)

        cond do
          existing_owned ->
            %{item: existing_owned, alreadyOwned: true}

          is_map(existing_credit) and existing_credit["item"] ->
            Kv.set(inventory_key, inventory ++ [existing_credit["item"]])
            %{item: existing_credit["item"]}

          true ->
            purchased_record =
              target_item
              |> stringify_keys()
              |> Map.put("purchasedAt", Anticeil.Core.Time.now_iso())
              |> Map.put("transactionId", order_id)
              |> Map.put("paymentGateway", gateway || "midtrans")

            Kv.set(inventory_key, inventory ++ [purchased_record])

            Kv.set(idempotency_key, %{
              "item" => purchased_record,
              "creditedAt" => purchased_record["purchasedAt"]
            })

            %{item: purchased_record}
        end
      end
    end
  end

  defp stringify_keys(map) when is_map(map) do
    Map.new(map, fn {key, value} -> {to_string(key), value} end)
  end

  defp get(map, key) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> nil
    end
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
