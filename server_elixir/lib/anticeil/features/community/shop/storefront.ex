defmodule AnticeilChatApi.Features.Community.Shop.Storefront do
  alias AnticeilChatApi.Core.Kv
  alias AnticeilChatApi.Features.Billing.{Dew, Shop}
  alias AnticeilChatApi.Features.Community.Shop.{Catalog, CatalogData, Fields}

  def get_shop_featured do
    stored_items = Catalog.get_or_seed_shop_items()
    featured_items = Enum.filter(stored_items, &(&1["featured"] == true))

    collections =
      case Kv.get("community_shop_collections", CatalogData.default_shop_collections()) do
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
              do: hd(CatalogData.default_shop_collections()),
              else: c
          end)

        _ ->
          []
      end

    collections =
      if collections == [], do: CatalogData.default_shop_collections(), else: collections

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
      safe_amount = amount |> Fields.to_number() |> round() |> max(1) |> min(50_000)
      new_balance = Dew.credit_paid_dew(caller_id, safe_amount)

      {:ok,
       %{
         success: true,
         message: "Berhasil menambahkan +#{safe_amount} Dew Permanen ke saldo Anda! 🎉",
         balance: new_balance
       }}
    end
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
        stored_items = Catalog.get_or_seed_shop_items()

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
                 "priceDew" => Fields.to_number(body["priceDew"]) |> Fields.non_zero(160),
                 "priceIdr" => Fields.to_number(body["priceIdr"]) |> Fields.non_zero(40_000),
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
        widgets = Fields.parse_json_value(widgets, %{})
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
end
