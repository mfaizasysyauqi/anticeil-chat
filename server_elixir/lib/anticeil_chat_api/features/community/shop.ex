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
