defmodule Anticeil.Features.Community.Shop.Catalog do
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Billing.Shop
  alias Anticeil.Features.Community.Shop.{CatalogData, Fields}

  def initial_shop_items do
    catalog = Shop.builtin_shop_catalog()

    CatalogData.builtin_shop_descriptions()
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
    |> Enum.reverse()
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

  defp retired_shop_item?(item) when is_map(item) do
    id = item["id"] || item[:id]
    MapSet.member?(CatalogData.legacy_retired_shop_ids(), id)
  end

  defp retired_shop_item?(_item), do: false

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
    Anticeil.Features.Community.Engine.Bootstrap.ensure_tables()
    raw_stored = Kv.get("community_shop_items", nil)
    stored_items = raw_stored |> sanitize_shop_items() |> Enum.reject(&retired_shop_item?/1)
    already_seeded = Kv.get(CatalogData.seed_key(), false) == true

    if not is_list(raw_stored) or not already_seeded do
      custom_items =
        Enum.filter(stored_items, fn item ->
          id = item["id"] || item[:id]

          not MapSet.member?(CatalogData.legacy_retired_shop_ids(), id) and
            not Map.has_key?(Shop.builtin_shop_catalog(), id) and item["isBuiltin"] != true
        end)

      custom_items = Enum.sort_by(custom_items, &(&1["createdAt"] || ""), :desc)
      stored_items = custom_items ++ initial_shop_items()
      Kv.set("community_shop_items", stored_items)
      Kv.set(CatalogData.seed_key(), true)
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
    if not Anticeil.Core.Users.is_official_platform_admin?(caller_id) do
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
            (body["allowDew"] != false and
               Fields.to_number(body["priceDew"] || body["priceOrbs"]) > 0)

        resolved_price_dew =
          if allow_dew,
            do:
              Fields.to_number(body["priceDew"])
              |> Fields.non_zero(160)
              |> then(
                &if(&1 > 0,
                  do: &1,
                  else: Fields.to_number(body["priceOrbs"]) |> Fields.non_zero(160)
                )
              ),
            else: 0

        resolved_price_idr =
          if allow_dew, do: 0, else: Fields.to_number(body["priceIdr"]) |> Fields.non_zero(45_000)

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
            if(body["discountPercent"], do: Fields.to_number(body["discountPercent"])),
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
          "createdAt" => Anticeil.Core.Time.now_iso()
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
    if not Anticeil.Core.Users.is_official_platform_admin?(caller_id) do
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
end
