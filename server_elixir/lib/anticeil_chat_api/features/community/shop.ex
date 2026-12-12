defmodule AnticeilChatApi.Features.Community.Shop do
  alias AnticeilChatApi.Core.Kv
  alias AnticeilChatApi.Features.Billing.{Dew, Shop}

  @builtin_shop_descriptions [
    %{
      id: "sleepy_kitty",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Kucing tidur mungil menguap sebentar lalu menyisakan kuping & ekor tenang."
    },
    %{
      id: "stellar_monocle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Busur astrolabe emas & bintang kutub berbinar sejenak di sisi avatar."
    },
    %{
      id: "froggy_lily",
      collection: "Anticeil Originals",
      featured: true,
      description: "Daun teratai keramik dengan tetes embun menetes lembut lalu kembali tenang."
    },
    %{
      id: "cherry_breeze",
      collection: "Anticeil Originals",
      featured: false,
      description: "Ranting sakura porselen melepaskan kelopak singkat sebelum kembali sunyi."
    },
    %{
      id: "midnight_cat_walk",
      collection: "Anticeil Originals",
      featured: true,
      description:
        "Jejak kaki kucing melintas singkat lalu menyisakan siluet kucing di bulan sabit."
    },
    %{
      id: "koi_serenity",
      collection: "Anticeil Originals",
      featured: false,
      description: "Ikan koi meluncur singkat dengan riak air halus sebelum kembali tenang."
    },
    %{
      id: "cyber_hud_strip",
      collection: "Anticeil Originals",
      featured: false,
      description:
        "Garis pemindai cyan melintas singkat lalu menyisakan aksen titanium minimalis."
    },
    %{
      id: "cozy_cat_frame",
      collection: "Anticeil Originals",
      featured: true,
      description:
        "Bingkai bezel ramping bertelinga kucing dengan kilau hangat sesaat di tepi atas."
    },
    %{
      id: "gilded_botanical_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: false,
      description: "Bingkai daun emas antik dengan kilau sudut lembut sesaat di pojok kartu."
    },
    %{
      id: "starlight_curtain",
      collection: "Anticeil Originals",
      featured: true,
      description: "Komet & kilau bintang tipis menyapu sejenak saat kartu profil dibuka."
    },
    %{
      id: "golden_petals_fx",
      collection: "Anticeil Originals",
      featured: false,
      description: "Hembusan daun ginkgo gugur sebentar menyisakan daun tenang di sudut bawah."
    }
  ]

  @legacy_retired_shop_ids MapSet.new([
                             "cyber_headset",
                             "cyber_hud",
                             "toxic_skull",
                             "sakura",
                             "flame_aura",
                             "angel_wings",
                             "ghost_smoke",
                             "electric_ring",
                             "galaxy_vortex",
                             "rage_veins",
                             "mystic_fire",
                             "silver_blade",
                             "manga_eyes",
                             "cosmic_blue",
                             "purple_singularity",
                             "shadow_hands",
                             "cyber_grid",
                             "golden_hive",
                             "crimson_neon",
                             "teal_sparkles",
                             "fireflies",
                             "aurora_glow",
                             "teal_ring",
                             "cyber_matrix",
                             "sakura_blossom",
                             "dark_void",
                             "dew_apprentice_badge",
                             "orbs_apprentice_badge",
                             "chrono_visor_3d",
                             "celestial_halo_3d",
                             "plasma_vortex_3d",
                             "sakura_prism_3d",
                             "azure_circuit_plate",
                             "nebula_crystal_plate",
                             "hive_prism_plate",
                             "gold_bee",
                             "obsidian_cyber_frame",
                             "azure_shards_fx",
                             "solar_fireflies_fx"
                           ])

  @seed_key "community_shop_catalog_seeded_v8_discord_play_once"

  @default_shop_collections [
    %{
      "id" => "anticeil_originals",
      "name" => "Anticeil Originals Collection",
      "tagline" => "KOLEKSI EKSKLUSIF ANTICEIL",
      "subtitle" =>
        "Koleksi dekorasi avatar, nameplate, bingkai, dan efek profil animasi eksklusif Anticeil.",
      "actionLabel" => "Lihat Koleksi",
      "items" => []
    }
  ]

  def legacy_retired_shop_ids, do: @legacy_retired_shop_ids
  def default_shop_collections, do: @default_shop_collections

  def initial_shop_items do
    catalog = Shop.builtin_shop_catalog()

    @builtin_shop_descriptions
    |> Enum.map(fn meta ->
      case catalog[meta.id] do
        nil ->
          nil

        spec ->
          item = %{
            "id" => spec.id,
            "name" => spec.name,
            "collection" => meta.collection,
            "category" => spec.category,
            "description" => meta.description,
            "allowDew" => spec.allowDew,
            "paidOnly" => spec.paidOnly == true,
            "priceIdr" => spec.priceIdr,
            "priceDew" => spec.priceDew,
            "priceOrbs" => spec.priceDew,
            "animatedUrl" => spec.animatedUrl,
            "gifUrl" => spec.gifUrl,
            "webpUrl" => spec.webpUrl,
            "staticFrameSrc" => spec.staticFrameSrc,
            "staticImageUrl" => spec.staticImageUrl,
            "videoUrl" => spec[:videoUrl],
            "previewIcon" => spec.previewIcon,
            "featured" => meta.featured == true,
            "isBuiltin" => true
          }

          if meta[:badge], do: Map.put(item, "badge", meta.badge), else: item
      end
    end)
    |> Enum.reject(&is_nil/1)
  end

  def is_shop_media_asset_url(url) when is_binary(url) do
    lower = url |> String.trim() |> String.downcase()

    cond do
      String.starts_with?(lower, [
        "data:image/apng",
        "data:image/png",
        "data:image/webp",
        "data:image/gif",
        "data:image/svg+xml",
        "data:video/webm",
        "data:video/mp4"
      ]) ->
        true

      true ->
        clean = lower |> String.split("?") |> List.first() |> String.split("#") |> List.first()

        String.ends_with?(clean, [
          ".apng",
          ".png",
          ".webp",
          ".gif",
          ".svg",
          ".webm",
          ".mp4"
        ])
    end
  end

  def is_shop_media_asset_url(_), do: false

  def is_builtin_shop_item?(item) when is_map(item) do
    id = item["id"] || item[:id]

    id not in [nil, ""] and
      (item["isBuiltin"] == true or Map.has_key?(Shop.builtin_shop_catalog(), id))
  end

  def is_builtin_shop_item?(_), do: false

  def sanitize_shop_items(items) when is_list(items) do
    {kept, _seen} =
      Enum.reduce(items, {[], MapSet.new()}, fn item, {kept, seen} ->
        cond do
          not is_map(item) or (item["id"] || item[:id]) in [nil, ""] ->
            {kept, seen}

          MapSet.member?(seen, item["id"] || item[:id]) ->
            {kept, seen}

          blocked_shop_item?(item) ->
            {kept, seen}

          not is_builtin_shop_item?(item) and not is_shop_media_asset_url(primary_asset(item)) ->
            {kept, seen}

          true ->
            {kept ++ [item], MapSet.put(seen, item["id"] || item[:id])}
        end
      end)

    kept
  end

  def sanitize_shop_items(_), do: []

  defp blocked_shop_item?(item) do
    collection = item["collection"] || item[:collection]
    name = String.downcase(to_string(item["name"] || item[:name] || ""))

    collection in ["Zenless Zone Zero", "Deadpool & Wolverine", "Dead by Daylight"] or
      Enum.any?(
        ["miyabi", "ellen joe", "burnice", "deadpool", "wolverine", "trapper"],
        &String.contains?(name, &1)
      )
  end

  defp primary_asset(item) do
    item["animatedUrl"] || item["gifUrl"] || item["webpUrl"] || item["bannerUrl"] ||
      item["previewIcon"] || item["staticFrameSrc"] || item["staticImageUrl"] || item["videoUrl"] ||
      item[:animatedUrl] || item[:gifUrl] || item[:previewIcon] || ""
  end

  def get_or_seed_shop_items do
    AnticeilChatApi.Features.Community.Engine.Bootstrap.ensure_tables()
    raw_stored = Kv.get("community_shop_items", nil)
    stored_items = sanitize_shop_items(raw_stored)
    already_seeded = Kv.get(@seed_key, false) == true

    if not is_list(raw_stored) or not already_seeded do
      custom_items =
        Enum.filter(stored_items, fn item ->
          id = item["id"] || item[:id]

          not MapSet.member?(@legacy_retired_shop_ids, id) and
            not Map.has_key?(Shop.builtin_shop_catalog(), id) and item["isBuiltin"] != true
        end)

      stored_items = initial_shop_items() ++ custom_items
      Kv.set("community_shop_items", stored_items)
      Kv.set(@seed_key, true)
      stored_items
    else
      if length(stored_items) != length(raw_stored) do
        Kv.set("community_shop_items", stored_items)
      end

      stored_items
    end
  end

  def get_shop_items(query \\ %{}) do
    category = (query["category"] || "") |> String.downcase() |> String.trim()
    collection = (query["collection"] || "") |> String.downcase() |> String.trim()
    q = (query["q"] || "") |> String.downcase() |> String.trim()

    get_or_seed_shop_items()
    |> Enum.filter(fn item ->
      (category in ["", "all"] or String.downcase(to_string(item["category"] || "")) == category) and
        (collection in ["", "all"] or
           String.downcase(to_string(item["collection"] || "")) == collection) and
        (q == "" or
           String.contains?(String.downcase(to_string(item["name"] || "")), q) or
           String.contains?(String.downcase(to_string(item["description"] || "")), q) or
           String.contains?(String.downcase(to_string(item["collection"] || "")), q))
    end)
  end

  def create_shop_item(caller_id, body) do
    if not AnticeilChatApi.Core.Users.is_official_platform_admin?(caller_id) do
      {:error, 403, %{success: false, message: "Khusus administrator resmi Anticeil."}}
    else
      primary_asset =
        body["animatedUrl"] || body["gifUrl"] || body["webpUrl"] || body["bannerUrl"] ||
          body["previewIcon"] || body["staticFrameSrc"] || body["staticImageUrl"] ||
          body["videoUrl"] || ""

      if not is_shop_media_asset_url(primary_asset) do
        {:error, 400,
         %{
           success: false,
           message:
             "Format item Shop wajib berupa APNG (.png/.apng), WebP (.webp), PNG (.png), WebM/MP4, atau GIF/SVG."
         }}
      else
        allow_dew =
          body["allowDew"] == true or
            (body["allowDew"] != false and to_number(body["priceDew"] || body["priceOrbs"]) > 0)

        resolved_price_dew =
          if allow_dew,
            do:
              to_number(body["priceDew"])
              |> non_zero(160)
              |> then(&if(&1 > 0, do: &1, else: to_number(body["priceOrbs"]) |> non_zero(160))),
            else: 0

        resolved_price_idr =
          if allow_dew, do: 0, else: to_number(body["priceIdr"]) |> non_zero(45_000)

        static_src = body["staticFrameSrc"] || body["staticImageUrl"]
        animated_src = body["animatedUrl"] || body["gifUrl"] || primary_asset

        item = %{
          "id" => body["id"] || "shop_custom_#{System.system_time(:millisecond)}",
          "name" => body["name"] || "Custom Product",
          "collection" => body["collection"] || "Anticeil Custom",
          "category" => body["category"] || "avatar_decoration",
          "description" => body["description"] || "Eksklusif dibuat oleh komunitas.",
          "allowDew" => allow_dew,
          "paidOnly" => if(allow_dew, do: body["paidOnly"] == true, else: false),
          "priceIdr" => resolved_price_idr,
          "priceDew" => resolved_price_dew,
          "priceOrbs" => resolved_price_dew,
          "discountPercent" =>
            if(body["discountPercent"], do: to_number(body["discountPercent"])),
          "animatedUrl" => animated_src,
          "gifUrl" => animated_src,
          "webpUrl" => body["webpUrl"],
          "staticFrameSrc" => static_src,
          "staticImageUrl" => static_src,
          "videoUrl" => body["videoUrl"],
          "bannerUrl" => body["bannerUrl"] || primary_asset,
          "previewIcon" => body["previewIcon"] || primary_asset,
          "badge" => body["badge"] || "Baru",
          "featured" => body["featured"] == true,
          "createdAt" => AnticeilChatApi.Core.Time.now_iso()
        }

        stored_items = get_or_seed_shop_items()

        updated = [
          item | Enum.reject(stored_items, &(is_map(&1) and (&1["id"] || &1[:id]) == item["id"]))
        ]

        Kv.set("community_shop_items", updated)

        {:ok,
         %{
           success: true,
           message: "Item berhasil ditambahkan ke katalog Shop!",
           item: item,
           items: updated
         }}
      end
    end
  end

  def delete_shop_item(caller_id, item_id) do
    if not AnticeilChatApi.Core.Users.is_official_platform_admin?(caller_id) do
      {:error, 403, %{success: false, message: "Khusus administrator resmi Anticeil."}}
    else
      stored_items = get_or_seed_shop_items()
      updated = Enum.reject(stored_items, &(is_map(&1) and (&1["id"] || &1[:id]) == item_id))
      Kv.set("community_shop_items", updated)

      {:ok,
       %{
         success: true,
         message: "Item berhasil dihapus dari katalog Shop!",
         deletedId: item_id
       }}
    end
  end

  def get_shop_featured do
    stored_items = get_or_seed_shop_items()
    featured_items = Enum.filter(stored_items, &(&1["featured"] == true))

    collections =
      case Kv.get("community_shop_collections", @default_shop_collections) do
        list when is_list(list) ->
          list
          |> Enum.filter(fn c ->
            is_map(c) and
              c["id"] not in ["zenless_zone_zero", "deadpool_wolverine", "dead_by_daylight"] and
              not Enum.any?(["Zenless", "Marvel", "Deadpool", "Daylight"], fn token ->
                String.contains?(to_string(c["name"] || ""), token)
              end)
          end)
          |> Enum.map(fn c ->
            if is_map(c) and c["id"] == "anticeil_native_core",
              do: hd(@default_shop_collections),
              else: c
          end)

        _ ->
          []
      end

    collections = if collections == [], do: @default_shop_collections, else: collections

    %{
      heroCollection: hd(collections),
      collections: collections,
      featuredItems:
        if(featured_items == [], do: Enum.take(stored_items, 8), else: featured_items)
    }
  end

  def update_shop_featured(caller_id, body) do
    if not AnticeilChatApi.Core.Users.is_official_platform_admin?(caller_id) do
      {:error, 403, %{success: false, message: "Khusus administrator resmi Anticeil."}}
    else
      if is_list(body["collections"]) do
        Kv.set("community_shop_collections", body["collections"])
      end

      {:ok, %{success: true, message: "Featured collections berhasil diperbarui!"}}
    end
  end

  def get_shop_balance(caller_id) do
    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      {:ok, Dew.load_user_dew_balance(caller_id)}
    end
  end

  def topup_shop_balance(caller_id, body) do
    if not AnticeilChatApi.Core.Users.is_official_platform_admin?(caller_id) do
      {:error, 403,
       %{
         success: false,
         error: "ADMIN_ONLY",
         message:
           "Dew diperoleh dari Misi (Dew Musiman) atau Top Up & bonus langganan Pollen/Nectar/Royal (Dew Permanen)."
       }}
    else
      amount = body["amount"] || 500
      safe_amount = amount |> to_number() |> round() |> max(1) |> min(50_000)
      new_balance = Dew.credit_paid_dew(caller_id, safe_amount)

      {:ok,
       %{
         success: true,
         message: "Berhasil menambahkan +#{safe_amount} Dew Permanen ke saldo Anda! 🎉",
         balance: new_balance
       }}
    end
  end

  def purchase_shop_item(caller_id, body) do
    if caller_id in [nil, "", "default-user", "anonymous"] do
      {:error, 401,
       %{success: false, message: "Harap masuk terlebih dahulu untuk membeli item Shop."}}
    else
      item_id = body["itemId"]
      currency = (body["currency"] || "dew") |> to_string() |> String.downcase()
      order_id = body["orderId"]

      stored_items = get_or_seed_shop_items()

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

  defp purchase_with_idr(caller_id, item_id, target_item, inventory, inventory_key, order_id) do
    price_idr = to_number(get_item(target_item, :priceIdr))

    case has_settled_shop_order(caller_id, item_id, order_id) do
      nil ->
        cap =
          AnticeilChatApi.Features.Family.Safeguards.check_family_spending_cap(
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
               "Pembayaran IDR memerlukan transaksi Midtrans atau Mayar yang sudah terverifikasi lunas."
           }}
        end

      settled_tx ->
        purchased =
          target_item
          |> stringify_item()
          |> Map.put("purchasedAt", AnticeilChatApi.Core.Time.now_iso())
          |> Map.put(
            "transactionId",
            settled_tx["id"] || "tx_#{System.system_time(:millisecond)}"
          )
          |> Map.put("paymentGateway", settled_tx["gateway"] || "midtrans")

        Kv.set(inventory_key, inventory ++ [purchased])

        AnticeilChatApi.Features.Family.Safeguards.notify_guardians_of_teen_purchase(
          caller_id,
          get_item(target_item, :name),
          "Rp #{AnticeilChatApi.Features.Family.Utils.format_number_id(price_idr)}"
        )

        {:ok,
         %{
           success: true,
           message: "Berhasil membeli #{get_item(target_item, :name)}! 🎉",
           item: purchased
         }}
    end
  end

  defp purchase_with_dew(caller_id, item_id, target_item, inventory_key) do
    :global.trans({{:user_economy, caller_id}, self()}, fn ->
      cost = to_number(get_item(target_item, :priceDew) || get_item(target_item, :priceOrbs))

      if cost <= 0 do
        {:error, 400, %{success: false, message: "Harga Dew item tidak valid."}}
      else
        fresh_inventory = Kv.get(inventory_key, [])
        fresh_inventory = if is_list(fresh_inventory), do: fresh_inventory, else: []

        case Enum.find(fresh_inventory, &(is_map(&1) and (&1["id"] || &1[:id]) == item_id)) do
          nil ->
            paid_only = get_item(target_item, :paidOnly) == true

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
              purchased =
                target_item
                |> stringify_item()
                |> Map.put("purchasedAt", AnticeilChatApi.Core.Time.now_iso())
                |> Map.put(
                  "transactionId",
                  "dew_#{System.system_time(:millisecond)}_#{random_suffix()}"
                )

              Kv.set(inventory_key, fresh_inventory ++ [purchased])

              AnticeilChatApi.Features.Family.Safeguards.notify_guardians_of_teen_purchase(
                caller_id,
                get_item(target_item, :name),
                "#{cost} Dew"
              )

              {:ok,
               %{
                 success: true,
                 message: "Berhasil membeli #{get_item(target_item, :name)}! 🎉",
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

  def get_shop_inventory(caller_id) do
    case Kv.get("community_shop_inventory_#{caller_id}", []) do
      list when is_list(list) -> {:ok, list}
      _ -> {:ok, []}
    end
  end

  def get_shop_wishlist(caller_id) do
    if caller_id in [nil, "", "default-user", "anonymous"] do
      {:ok, []}
    else
      case Kv.get("community_shop_wishlist_#{caller_id}", nil) do
        list when is_list(list) ->
          {:ok, list}

        _ ->
          {:ok, wishlist_from_profile(caller_id)}
      end
    end
  end

  def toggle_shop_wishlist(caller_id, item_id, body \\ %{}) do
    if caller_id in [nil, "", "default-user", "anonymous"] do
      {:error, 401,
       %{
         success: false,
         message: "Harap masuk terlebih dahulu",
         isWishlisted: false,
         wishlist: []
       }}
    else
      wishlist_key = "community_shop_wishlist_#{caller_id}"

      current =
        case Kv.get(wishlist_key, nil) do
          list when is_list(list) -> list
          _ -> wishlist_from_profile(caller_id)
        end

      if Enum.any?(current, &(is_map(&1) and (&1["id"] || &1[:id]) == item_id)) do
        updated = Enum.reject(current, &(is_map(&1) and (&1["id"] || &1[:id]) == item_id))
        Kv.set(wishlist_key, updated)
        sync_wishlist_to_profile(caller_id, updated)
        {:ok, %{success: true, isWishlisted: false, wishlist: updated}}
      else
        stored_items = get_or_seed_shop_items()

        target =
          Enum.find(stored_items, &(is_map(&1) and (&1["id"] || &1[:id]) == item_id)) ||
            Shop.builtin_shop_catalog()[item_id] ||
            (is_map(body["item"]) && Map.put(body["item"], "id", item_id)) ||
            (body["name"] &&
               %{
                 "id" => item_id,
                 "name" => body["name"],
                 "category" => body["category"] || "avatar_decoration",
                 "collection" => body["collection"] || "Anticeil Custom",
                 "description" => body["description"] || "Item wishlist: #{body["name"]}",
                 "priceDew" => to_number(body["priceDew"]) |> non_zero(160),
                 "priceIdr" => to_number(body["priceIdr"]) |> non_zero(40_000),
                 "previewIcon" => body["previewIcon"] || "🎁"
               }) ||
            (item_id && %{"id" => item_id, "name" => item_id})

        if target do
          updated = current ++ [target]
          Kv.set(wishlist_key, updated)
          sync_wishlist_to_profile(caller_id, updated)
          {:ok, %{success: true, isWishlisted: true, wishlist: updated}}
        else
          {:ok, %{success: true, isWishlisted: false, wishlist: current}}
        end
      end
    end
  end

  defp wishlist_from_profile(caller_id) do
    case AnticeilChatApi.Core.Db.query(
           "SELECT widgets FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1",
           [caller_id]
         ) do
      {:ok, [%{"widgets" => widgets} | _]} ->
        widgets = parse_json_value(widgets, %{})
        if is_list(widgets["wishlist"]), do: widgets["wishlist"], else: []

      _ ->
        []
    end
  end

  defp sync_wishlist_to_profile(caller_id, wishlist) do
    AnticeilChatApi.Core.Db.query(
      """
      UPDATE anticeil_user_profiles
      SET widgets = jsonb_set(COALESCE(widgets, '{}'::jsonb), '{wishlist}', $1::jsonb),
          updated_at = NOW()
      WHERE user_id = $2
      """,
      [Jason.encode!(wishlist), caller_id]
    )
  end

  defp has_settled_shop_order(user_id, item_id, order_id) do
    expected_plan_id = "shop_#{item_id}"

    from_db =
      case AnticeilChatApi.Core.Db.query(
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

  defp stringify_item(item) when is_map(item) do
    Map.new(item, fn {key, value} -> {to_string(key), value} end)
  end

  defp get_item(item, key) when is_map(item) do
    cond do
      Map.has_key?(item, key) -> item[key]
      Map.has_key?(item, to_string(key)) -> item[to_string(key)]
      true -> nil
    end
  end

  defp get_item(_, _), do: nil

  defp parse_json_value(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json_value(value, _fallback), do: value || %{}

  defp random_suffix do
    :crypto.strong_rand_bytes(2) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end

  def equip_item(caller_id, body) do
    if caller_id in [nil, "", "default-user", "anonymous"] do
      {:error, 401,
       %{success: false, message: "Harap masuk terlebih dahulu untuk memasang item."}}
    else
      item_id = body["itemId"]
      slot = body["slot"]

      if item_id in [nil, ""] do
        {:error, 400, %{success: false, message: "itemId wajib diisi."}}
      else
        inventory = Kv.get("community_shop_inventory_#{caller_id}", [])
        inventory = if is_list(inventory), do: inventory, else: []
        owned = Enum.find(inventory, &(is_map(&1) and (&1["id"] || &1[:id]) == item_id))
        stored = get_or_seed_shop_items()

        catalog =
          Enum.find(stored, &(is_map(&1) and (&1["id"] || &1[:id]) == item_id)) ||
            Shop.builtin_shop_catalog()[item_id]

        resolved = owned || catalog
        is_reset_none = item_id in ["none", "default"]

        is_free =
          is_map(resolved) and to_number(get_item(resolved, :priceIdr)) == 0 and
            to_number(get_item(resolved, :priceDew) || get_item(resolved, :priceOrbs)) == 0

        has_nectar_perk =
          if owned == nil and not is_reset_none and is_map(resolved) and
               (get_item(resolved, :badge) == "Nectar" or
                  get_item(resolved, :collection) == "Nectar Exclusive") do
            active_nectar?(caller_id)
          else
            false
          end

        if not is_reset_none and owned == nil and not is_free and not has_nectar_perk do
          {:error, 403,
           %{
             success: false,
             error: "ITEM_NOT_OWNED",
             message: "Anda belum memiliki item ini. Silakan beli di Shop terlebih dahulu."
           }}
        else
          do_equip(caller_id, item_id, slot, resolved)
        end
      end
    end
  end

  defp do_equip(caller_id, item_id, slot, resolved) do
    category = String.downcase(to_string(get_item(resolved, :category) || slot || ""))

    media_url =
      Enum.find(
        [
          :animatedUrl,
          :gifUrl,
          :webpUrl,
          :bannerUrl,
          :previewIcon,
          :staticFrameSrc,
          :staticImageUrl
        ],
        fn key -> is_map(resolved) and get_item(resolved, key) not in [nil, ""] end
      )
      |> then(&if(&1, do: get_item(resolved, &1), else: nil))

    is_media_url =
      is_binary(media_url) and
        Enum.any?(["http://", "https://", "/", "data:image"], &String.starts_with?(media_url, &1))

    existing_widgets = AnticeilChatApi.Features.Users.ProfileStore.get_widgets(caller_id)

    custom_urls =
      if is_map(existing_widgets["customCosmeticUrls"]),
        do: existing_widgets["customCosmeticUrls"],
        else: %{}

    patch = %{
      widgets: existing_widgets
    }

    is_reset_none = item_id in ["none", "default"]

    {resolved_slot, patch, custom_urls} =
      cond do
        category == "avatar_decoration" or slot == "avatarDecoration" ->
          {custom, patch} =
            set_slot(
              patch,
              :avatarDecoration,
              item_id,
              "avatarDecoration",
              custom_urls,
              is_media_url,
              media_url,
              is_reset_none
            )

          {"avatarDecoration", patch, custom}

        category == "nameplate" or slot == "nameplate" ->
          {custom, patch} =
            set_slot(
              patch,
              :nameplate,
              item_id,
              "nameplate",
              custom_urls,
              is_media_url,
              media_url,
              is_reset_none
            )

          {"nameplate", patch, custom}

        category == "profile_effect" or slot == "profileEffect" ->
          {custom, patch} =
            set_slot(
              patch,
              :profileEffect,
              item_id,
              "profileEffect",
              custom_urls,
              is_media_url,
              media_url,
              is_reset_none
            )

          {"profileEffect", patch, custom}

        category == "profile_frame" or slot == "profileFrame" ->
          {custom, patch} =
            set_slot(
              patch,
              :profileFrame,
              item_id,
              "profileFrame",
              custom_urls,
              is_media_url,
              media_url,
              is_reset_none
            )

          {"profileFrame", patch, custom}

        category == "profile_banner" or slot == "bannerUrl" ->
          {custom, patch} =
            set_media_slot(
              patch,
              "bannerUrl",
              :bannerUrl,
              item_id,
              "equippedBannerId",
              custom_urls,
              is_media_url,
              media_url,
              is_reset_none
            )

          {"bannerUrl", patch, custom}

        category == "animated_avatar" or slot == "avatarUrl" ->
          {custom, patch} =
            set_media_slot(
              patch,
              "avatarUrl",
              :avatarUrl,
              item_id,
              "equippedAvatarId",
              custom_urls,
              is_media_url,
              media_url,
              is_reset_none
            )

          {"avatarUrl", patch, custom}

        category == "bundle" or slot == "bundle" ->
          bundle_items =
            if is_map(resolved) and is_list(resolved["bundleItems"]),
              do: resolved["bundleItems"],
              else: []

          do_bundle(patch, custom_urls, bundle_items, item_id, is_media_url, media_url)

        true ->
          {Map.put(patch, :theme, item_id), custom_urls, "theme"}
          |> then(fn {p, c, s} -> {s, p, c} end)
      end

    widgets = Map.put(patch[:widgets], "customCosmeticUrls", custom_urls)
    patch = Map.put(patch, :widgets, widgets)
    profile = AnticeilChatApi.Features.Users.ProfileStore.persist(caller_id, patch)

    {:ok, %{success: true, slot: resolved_slot, itemId: item_id, profile: profile}}
  end

  defp set_slot(
         patch,
         key,
         item_id,
         custom_key,
         custom_urls,
         is_media_url,
         media_url,
         is_reset_none
       ) do
    custom =
      cond do
        is_media_url and media_url -> Map.put(custom_urls, custom_key, media_url)
        is_reset_none -> Map.delete(custom_urls, custom_key)
        true -> custom_urls
      end

    {custom, Map.put(patch, key, item_id)}
  end

  defp set_media_slot(
         patch,
         widget_key,
         patch_key,
         item_id,
         equipped_key,
         custom_urls,
         is_media_url,
         media_url,
         is_reset_none
       ) do
    widgets = patch[:widgets]

    cond do
      is_media_url and media_url ->
        widgets = Map.put(widgets, equipped_key, item_id)
        patch = patch |> Map.put(patch_key, media_url) |> Map.put(:widgets, widgets)
        {Map.put(custom_urls, widget_key, media_url), patch}

      is_reset_none ->
        widgets = Map.delete(widgets, equipped_key)
        patch = patch |> Map.put(patch_key, nil) |> Map.put(:widgets, widgets)
        {Map.delete(custom_urls, widget_key), patch}

      true ->
        {custom_urls, patch}
    end
  end

  defp do_bundle(patch, custom_urls, bundle_items, item_id, is_media_url, media_url) do
    if bundle_items != [] do
      Enum.reduce(bundle_items, {"bundle", patch, custom_urls}, fn piece, {slot, patch, custom} ->
        piece_category = String.downcase(to_string(piece["category"] || ""))

        piece_media =
          Enum.find(
            [
              :animatedUrl,
              :gifUrl,
              :webpUrl,
              :bannerUrl,
              :previewIcon,
              :staticFrameSrc,
              :staticImageUrl
            ],
            fn key -> is_map(piece) and piece[key] not in [nil, ""] end
          )
          |> then(&if(&1, do: piece[&1], else: nil))

        piece_id = piece["id"]

        case piece_category do
          "avatar_decoration" ->
            custom =
              if piece_media, do: Map.put(custom, "avatarDecoration", piece_media), else: custom

            {slot, Map.put(patch, :avatarDecoration, piece_id), custom}

          "nameplate" ->
            custom = if piece_media, do: Map.put(custom, "nameplate", piece_media), else: custom
            {slot, Map.put(patch, :nameplate, piece_id), custom}

          "profile_effect" ->
            custom =
              if piece_media, do: Map.put(custom, "profileEffect", piece_media), else: custom

            {slot, Map.put(patch, :profileEffect, piece_id), custom}

          "profile_frame" ->
            custom =
              if piece_media, do: Map.put(custom, "profileFrame", piece_media), else: custom

            {slot, Map.put(patch, :profileFrame, piece_id), custom}

          "profile_banner" ->
            {slot, if(piece_media, do: Map.put(patch, :bannerUrl, piece_media), else: patch),
             custom}

          "animated_avatar" ->
            {slot, if(piece_media, do: Map.put(patch, :avatarUrl, piece_media), else: patch),
             custom}

          _ ->
            {slot, patch, custom}
        end
      end)
    else
      if is_media_url and media_url do
        custom =
          custom_urls
          |> Map.put("avatarDecoration", media_url)
          |> Map.put("profileEffect", media_url)

        patch =
          patch
          |> Map.put(:avatarDecoration, item_id)
          |> Map.put(:profileEffect, item_id)

        {"bundle", patch, custom}
      else
        {"bundle", patch, custom_urls}
      end
    end
  end

  defp active_nectar?(user_id) do
    case AnticeilChatApi.Core.Db.query(
           "SELECT plan_id, status, renews_at FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1",
           [user_id]
         ) do
      {:ok, [row | _]} ->
        active =
          row["status"] == "active" or
            (row["status"] == "canceled" and
               AnticeilChatApi.Core.Time.parse_ms(row["renews_at"]) >
                 System.system_time(:millisecond))

        active and row["plan_id"] in ["nectar_boost", "royal_enterprise"]

      _ ->
        false
    end
  end

  defp non_zero(value, fallback) do
    number = to_number(value)
    if number > 0, do: number, else: fallback
  end

  defp to_number(value) when is_number(value), do: value
  defp to_number(nil), do: 0

  defp to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 0
    end
  end

  defp to_number(_), do: 0
end
