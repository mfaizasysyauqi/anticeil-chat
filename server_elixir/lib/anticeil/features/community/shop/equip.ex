defmodule AnticeilChatApi.Features.Community.Shop.Equip do
  alias AnticeilChatApi.Core.Kv
  alias AnticeilChatApi.Features.Billing.Shop
  alias AnticeilChatApi.Features.Community.Shop.{Catalog, Fields}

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
        stored = Catalog.get_or_seed_shop_items()

        catalog =
          Enum.find(stored, &(is_map(&1) and (&1["id"] || &1[:id]) == item_id)) ||
            Shop.builtin_shop_catalog()[item_id]

        resolved = owned || catalog
        is_reset_none = item_id in ["none", "default"]

        is_free =
          is_map(resolved) and Fields.to_number(Fields.get_item(resolved, :priceIdr)) == 0 and
            Fields.to_number(
              Fields.get_item(resolved, :priceDew) || Fields.get_item(resolved, :priceOrbs)
            ) == 0

        has_nectar_perk =
          if owned == nil and not is_reset_none and is_map(resolved) and
               (Fields.get_item(resolved, :badge) == "Nectar" or
                  Fields.get_item(resolved, :collection) == "Nectar Exclusive") do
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
    category = String.downcase(to_string(Fields.get_item(resolved, :category) || slot || ""))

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
        fn key -> is_map(resolved) and Fields.get_item(resolved, key) not in [nil, ""] end
      )
      |> then(&if(&1, do: Fields.get_item(resolved, &1), else: nil))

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
end
