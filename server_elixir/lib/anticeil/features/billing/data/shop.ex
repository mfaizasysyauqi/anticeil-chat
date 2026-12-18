defmodule Anticeil.Features.Billing.Shop do
  alias Anticeil.Core.Kv

  @cosmetic_asset_version "20261218_r41"
  def cosmetic_asset_version, do: @cosmetic_asset_version

  @builtin_ids [
    {"sleepy_kitty", "Sleepy Kitty", "avatar_decoration", true, true, 0, 200},
    {"stellar_monocle", "Astral Loupe", "avatar_decoration", true, true, 0, 260},
    {"crimson_kitsune", "Kitsune Mask", "avatar_decoration", true, true, 0, 220},
    {"aurora_tiara", "Frost Tiara", "avatar_decoration", true, true, 0, 240},
    {"froggy_lily", "Pond Sprout", "avatar_decoration", true, false, 0, 180},
    {"cherry_breeze", "Sakura Twigs", "avatar_decoration", true, false, 0, 180},
    {"jade_bonsai", "Jade Bonsai", "avatar_decoration", true, false, 0, 180},
    {"midnight_cat_walk", "Midnight Alleys", "nameplate", true, false, 0, 160},
    {"koi_serenity", "Zen Koi Pond", "nameplate", true, false, 0, 160},
    {"sunset_torii", "Sunset Torii", "nameplate", true, false, 0, 160},
    {"moss_terrarium", "Moss Terrarium", "nameplate", true, false, 0, 160},
    {"gilded_botanical_frame", "Botanical Filigree", "profile_frame", true, false, 0, 140},
    {"obsidian_katana_frame", "Obsidian Prism", "profile_frame", true, false, 0, 140},
    {"crimson_lantern_frame", "Lantern Silk", "profile_frame", true, true, 0, 180},
    {"starlight_curtain", "Prism Veil", "profile_effect", true, false, 0, 140},
    {"golden_petals_fx", "Autumn Drift", "profile_effect", true, false, 0, 140},
    {"jade_fireflies_fx", "Firefly Hollow", "profile_effect", true, false, 0, 140},
    {"void_horns", "Obsidian Horns", "avatar_decoration", true, false, 0, 190},
    {"lava_forge_plate", "Molten Forge", "nameplate", true, false, 0, 170},
    {"prism_wave_plate", "Prism Wave", "nameplate", true, true, 0, 180},
    {"crystal_seraph_frame", "Seraph Wings", "profile_frame", true, true, 0, 280},
    {"amber_stag_frame", "Amber Stag", "profile_frame", true, false, 0, 240},
    {"cyber_glitch_fx", "Cyber Glitch", "profile_effect", true, false, 0, 170},
    {"meteor_shower_fx", "Meteor Shower", "profile_effect", true, true, 0, 200},
    {"witch_hat_deco", "Mystic Witch Hat", "avatar_decoration", true, true, 0, 240},
    {"neon_arcade_plate", "Neon Arcade", "nameplate", true, false, 0, 180},
    {"skeleton_crown_deco", "Bone Crown", "avatar_decoration", true, false, 0, 220},
    {"skeleton_ribcage_frame", "Ossuary Frame", "profile_frame", true, true, 0, 260},
    {"skeleton_crypt_plate", "Crypt Bone Plate", "nameplate", true, false, 0, 170},
    {"skeleton_soul_fx", "Soul Wisp", "profile_effect", true, false, 0, 180},
    {"skeleton_reaper_bundle", "4pc Skeleton Bundle", "bundle", true, true, 0, 640},
    {"black_cat_ears_deco", "Velvet Cat Ears", "avatar_decoration", true, false, 0, 220},
    {"black_cat_prowl_frame", "Midnight Cat Frame", "profile_frame", true, true, 0, 260},
    {"black_cat_moon_plate", "Moonlit Cat Plate", "nameplate", true, false, 0, 170},
    {"black_cat_paws_fx", "Phantom Paws", "profile_effect", true, false, 0, 180},
    {"black_cat_bundle", "4pc Black Cat Bundle", "bundle", true, true, 0, 640},
    {"knight_helm_deco", "Paladin Crest Helm", "avatar_decoration", true, false, 0, 230},
    {"knight_bastion_frame", "Bastion Shield Frame", "profile_frame", true, true, 0, 270},
    {"knight_herald_plate", "Vanguard Shield Plate", "nameplate", true, false, 0, 170},
    {"knight_slash_fx", "Valor Slash", "profile_effect", true, false, 0, 180},
    {"knight_vanguard_bundle", "4pc Royal Knight Bundle", "bundle", true, true, 0, 660},
    {"autumn_leaf_crown_deco", "Maple Crown", "avatar_decoration", true, false, 0, 220},
    {"autumn_wood_frame", "Amberwood Frame", "profile_frame", true, true, 0, 260},
    {"autumn_maple_plate", "Crimson Maple Plate", "nameplate", true, false, 0, 170},
    {"autumn_gust_fx", "Maple Gust", "profile_effect", true, false, 0, 180},
    {"autumn_harvest_bundle", "4pc Autumn Harvest Bundle", "bundle", true, true, 0, 640},
    {"summer_hibiscus_deco", "Sunlit Hibiscus", "avatar_decoration", true, false, 0, 220},
    {"summer_coast_frame", "Coral Wave Frame", "profile_frame", true, true, 0, 260},
    {"summer_sunset_plate", "Tropical Sunset Plate", "nameplate", true, false, 0, 170},
    {"summer_sunburst_fx", "Sunburst Splash", "profile_effect", true, false, 0, 180},
    {"summer_sunlit_bundle", "4pc Summer Sunlit Bundle", "bundle", true, true, 0, 640},
    {"ghost_boo_deco", "Floating Boo", "avatar_decoration", true, false, 0, 220},
    {"ghost_haunt_frame", "Ectoplasm Frame", "profile_frame", true, true, 0, 260},
    {"ghost_boo_plate", "Haunted Manor Plate", "nameplate", true, false, 0, 170},
    {"ghost_haunt_fx", "Phantom Boo!", "profile_effect", true, false, 0, 180},
    {"ghost_phantom_bundle", "4pc Phantom Boo Bundle", "bundle", true, true, 0, 640},
    {"winter_snowflake_deco", "Frostfall Crown", "avatar_decoration", true, false, 0, 220},
    {"winter_glacier_frame", "Glacial Crystal Frame", "profile_frame", true, true, 0, 260},
    {"winter_aurora_plate", "Aurora Snow Plate", "nameplate", true, false, 0, 170},
    {"winter_blizzard_fx", "Snowfall Flurry", "profile_effect", true, false, 0, 180},
    {"winter_frost_bundle", "4pc Frostfall Winter Bundle", "bundle", true, true, 0, 640},
    {"spring_blossom_deco", "Sakura Meadow Crown", "avatar_decoration", true, false, 0, 220},
    {"spring_vine_frame", "Verdant Vine Frame", "profile_frame", true, true, 0, 260},
    {"spring_meadow_plate", "Spring Meadow Plate", "nameplate", true, false, 0, 170},
    {"spring_petal_fx", "Petal Breeze", "profile_effect", true, false, 0, 180},
    {"spring_bloom_bundle", "4pc Spring Blossom Bundle", "bundle", true, true, 0, 640},
    {"king_crown_deco", "Sovereign Imperial Crown", "avatar_decoration", true, false, 0, 230},
    {"king_throne_frame", "Sovereign Gilded Frame", "profile_frame", true, true, 0, 270},
    {"king_royal_plate", "Imperial Velvet Plate", "nameplate", true, false, 0, 170},
    {"king_scepter_fx", "Royal Decree", "profile_effect", true, false, 0, 180},
    {"king_sovereign_bundle", "4pc Royal Sovereign Bundle", "bundle", true, true, 0, 660},
    {"queen_tiara_deco", "Empress Diadem Tiara", "avatar_decoration", true, false, 0, 230},
    {"queen_regalia_frame", "Empress Filigree Frame", "profile_frame", true, true, 0, 270},
    {"queen_velvet_plate", "Empress Amethyst Plate", "nameplate", true, false, 0, 170},
    {"queen_radiance_fx", "Empress Radiance", "profile_effect", true, false, 0, 180},
    {"queen_empress_bundle", "4pc Royal Empress Bundle", "bundle", true, true, 0, 660},
    {"chess_knight_deco", "Grandmaster Knight Crest", "avatar_decoration", true, false, 0, 230},
    {"chess_board_frame", "Grandmaster Gambit Frame", "profile_frame", true, true, 0, 270},
    {"chess_checkmate_plate", "Checkmate Gambit Plate", "nameplate", true, false, 0, 170},
    {"chess_gambit_fx", "Checkmate Gambit", "profile_effect", true, false, 0, 180},
    {"chess_grandmaster_bundle", "4pc Grandmaster Chess Bundle", "bundle", true, true, 0, 660},
    {"farmer_hat_deco", "Straw Sunhat & Wheat", "avatar_decoration", true, false, 0, 220},
    {"farmer_barn_frame", "Homestead Barn Frame", "profile_frame", true, true, 0, 260},
    {"farmer_meadow_plate", "Sunlit Homestead Plate", "nameplate", true, false, 0, 170},
    {"farmer_harvest_fx", "Harvest Bounty", "profile_effect", true, false, 0, 180},
    {"farmer_harvest_bundle", "4pc Homestead Harvest Bundle", "bundle", true, true, 0, 640},
    {"idn_garuda_deco", "Nusantara Siger Crown", "avatar_decoration", true, false, 0, 230},
    {"idn_batik_frame", "Nusantara Pusaka Frame", "profile_frame", true, true, 0, 270},
    {"idn_nusantara_plate", "Garuda Batik Plate", "nameplate", true, false, 0, 170},
    {"idn_pusaka_fx", "Nusantara Pusaka", "profile_effect", true, false, 0, 180},
    {"idn_nusantara_bundle", "4pc Nusantara Heritage Bundle", "bundle", true, true, 0, 660},
    {"jpn_kabuto_deco", "Shogun Kabuto Crest", "avatar_decoration", true, false, 0, 230},
    {"jpn_torii_frame", "Crimson Torii Frame", "profile_frame", true, true, 0, 270},
    {"jpn_origami_plate", "Hinomaru Torii Plate", "nameplate", true, false, 0, 170},
    {"jpn_lantern_fx", "Origami & Lanterns", "profile_effect", true, false, 0, 180},
    {"jpn_shogun_bundle", "4pc Shogun Sakura Bundle", "bundle", true, true, 0, 660},
    {"capybara_ear_deco", "Capybara Ears", "avatar_decoration", true, false, 0, 220},
    {"capybara_pool_frame", "Capybara Onsen Frame", "profile_frame", true, false, 0, 260},
    {"capybara_river_plate", "Capybara River Plate", "nameplate", true, false, 0, 170},
    {"capybara_splash_fx", "Capybara Splash FX", "profile_effect", true, false, 0, 180},
    {"capybara_bundle", "4pc Capybara Onsen Bundle", "bundle", true, true, 0, 640}
  ]

  @bundle_children %{
    "skeleton_reaper_bundle" => [
      "skeleton_crown_deco",
      "skeleton_ribcage_frame",
      "skeleton_crypt_plate",
      "skeleton_soul_fx"
    ],
    "black_cat_bundle" => [
      "black_cat_ears_deco",
      "black_cat_prowl_frame",
      "black_cat_moon_plate",
      "black_cat_paws_fx"
    ],
    "knight_vanguard_bundle" => [
      "knight_helm_deco",
      "knight_bastion_frame",
      "knight_herald_plate",
      "knight_slash_fx"
    ],
    "autumn_harvest_bundle" => [
      "autumn_leaf_crown_deco",
      "autumn_wood_frame",
      "autumn_maple_plate",
      "autumn_gust_fx"
    ],
    "summer_sunlit_bundle" => [
      "summer_hibiscus_deco",
      "summer_coast_frame",
      "summer_sunset_plate",
      "summer_sunburst_fx"
    ],
    "ghost_phantom_bundle" => [
      "ghost_boo_deco",
      "ghost_haunt_frame",
      "ghost_boo_plate",
      "ghost_haunt_fx"
    ],
    "winter_frost_bundle" => [
      "winter_snowflake_deco",
      "winter_glacier_frame",
      "winter_aurora_plate",
      "winter_blizzard_fx"
    ],
    "spring_bloom_bundle" => [
      "spring_blossom_deco",
      "spring_vine_frame",
      "spring_meadow_plate",
      "spring_petal_fx"
    ],
    "king_sovereign_bundle" => [
      "king_crown_deco",
      "king_throne_frame",
      "king_royal_plate",
      "king_scepter_fx"
    ],
    "queen_empress_bundle" => [
      "queen_tiara_deco",
      "queen_regalia_frame",
      "queen_velvet_plate",
      "queen_radiance_fx"
    ],
    "chess_grandmaster_bundle" => [
      "chess_knight_deco",
      "chess_board_frame",
      "chess_checkmate_plate",
      "chess_gambit_fx"
    ],
    "farmer_harvest_bundle" => [
      "farmer_hat_deco",
      "farmer_barn_frame",
      "farmer_meadow_plate",
      "farmer_harvest_fx"
    ],
    "idn_nusantara_bundle" => [
      "idn_garuda_deco",
      "idn_batik_frame",
      "idn_nusantara_plate",
      "idn_pusaka_fx"
    ],
    "jpn_shogun_bundle" => [
      "jpn_kabuto_deco",
      "jpn_torii_frame",
      "jpn_origami_plate",
      "jpn_lantern_fx"
    ],
    "capybara_bundle" => [
      "capybara_ear_deco",
      "capybara_pool_frame",
      "capybara_river_plate",
      "capybara_splash_fx"
    ]
  }

  def bundle_child_ids(bundle_id), do: Map.get(@bundle_children, to_string(bundle_id || ""), [])

  def builtin_shop_catalog do
    Map.new(@builtin_ids, fn {id, name, category, allow_dew, paid_only, price_idr, price_dew} ->
      {id,
       Map.merge(
         %{
           id: id,
           name: name,
           category: category,
           allowDew: allow_dew,
           paidOnly: paid_only,
           priceIdr: price_idr,
           priceDew: price_dew
         },
         blender_media(id)
       )}
    end)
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

            extra_records = expand_bundle_records(target_item.id, inventory, purchased_record["purchasedAt"], order_id, gateway || "midtrans")
            Kv.set(inventory_key, inventory ++ [purchased_record] ++ extra_records)

            Kv.set(idempotency_key, %{
              "item" => purchased_record,
              "creditedAt" => purchased_record["purchasedAt"]
            })

            %{item: purchased_record}
        end
      end
    end
  end

  def expand_bundle_records(item_id, existing_inventory, purchased_at, tx_id, gateway) do
    existing_ids = MapSet.new(existing_inventory, &to_string(&1["id"] || &1[:id] || ""))
    catalog = builtin_shop_catalog()

    bundle_child_ids(item_id)
    |> Enum.reject(&MapSet.member?(existing_ids, &1))
    |> Enum.flat_map(fn child_id ->
      case Map.get(catalog, child_id) do
        nil ->
          []

        child ->
          [
            child
            |> stringify_keys()
            |> Map.put("purchasedAt", purchased_at)
            |> Map.put("transactionId", tx_id)
            |> Map.put("paymentGateway", gateway)
          ]
      end
    end)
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
