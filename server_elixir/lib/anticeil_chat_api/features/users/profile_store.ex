defmodule AnticeilChatApi.Features.Users.ProfileStore do
  alias AnticeilChatApi.Core.{Db, Kv}

  def get_widgets(user_id) do
    from_db =
      case Db.query("SELECT widgets FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1", [
             user_id
           ]) do
        {:ok, [row | _]} -> parse_json(row["widgets"], nil)
        _ -> nil
      end

    from_db ||
      case Kv.get("user_profile_kv_#{user_id}", nil) do
        %{} = kv -> parse_json(kv["widgets"], %{})
        _ -> %{}
      end
  end

  def persist(user_id, patch) do
    existing_widgets = get_widgets(user_id)
    patch_widgets = if is_map(patch[:widgets]), do: patch[:widgets], else: %{}
    widgets = Map.merge(existing_widgets, patch_widgets)

    widgets =
      Enum.reduce(
        [:avatarDecoration, :nameplate, :profileEffect, :profileFrame, :theme],
        widgets,
        fn key, acc ->
          if Map.has_key?(patch, key), do: Map.put(acc, to_string(key), patch[key]), else: acc
        end
      )

    has_avatar = Map.has_key?(patch, :avatarUrl)
    avatar_url = patch[:avatarUrl]
    has_banner = Map.has_key?(patch, :bannerUrl)
    banner_url = patch[:bannerUrl]

    Db.query(
      """
      UPDATE anticeil_user_profiles
      SET widgets = $1::jsonb,
          avatar_url = CASE WHEN $2::boolean THEN $3::text ELSE avatar_url END,
          banner_url = CASE WHEN $4::boolean THEN $5::text ELSE banner_url END,
          updated_at = NOW()
      WHERE user_id = $6
      """,
      [Jason.encode!(widgets), has_avatar, avatar_url, has_banner, banner_url, user_id]
    )

    kv_existing =
      case Kv.get("user_profile_kv_#{user_id}", nil) do
        %{} = kv -> kv
        _ -> %{}
      end

    kv_next =
      kv_existing
      |> Map.put("widgets", widgets)
      |> then(&if(has_avatar, do: Map.put(&1, "avatarUrl", avatar_url), else: &1))
      |> then(&if(has_banner, do: Map.put(&1, "bannerUrl", banner_url), else: &1))

    Kv.set("user_profile_kv_#{user_id}", kv_next)

    kv_next
    |> Map.put("displayNameStyle", widgets["displayNameStyle"] || "default")
    |> Map.put("avatarDecoration", widgets["avatarDecoration"] || "none")
    |> Map.put("nameplate", widgets["nameplate"] || "none")
    |> Map.put("profileEffect", widgets["profileEffect"] || "none")
    |> Map.put("profileFrame", widgets["profileFrame"] || "none")
    |> Map.put("customCosmeticUrls", widgets["customCosmeticUrls"] || %{})
  end

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} when is_map(decoded) -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, _fallback) when is_map(value), do: value
  defp parse_json(_, fallback), do: fallback

  def sanitize_public_connections(raw_list) do
    if(is_list(raw_list), do: raw_list, else: [])
    |> Enum.filter(&is_map(&1))
    |> Enum.map(fn c ->
      %{
        "id" => c["id"] || nil,
        "platformId" => c["platformId"] || "custom",
        "platformName" => c["platformName"] || c["platformId"] || "App",
        "icon" => c["icon"] || nil,
        "accountName" => c["accountName"] || nil,
        "displayName" => c["displayName"] || c["accountName"] || nil,
        "profileUrl" => c["profileUrl"] || nil,
        "avatarUrl" => c["avatarUrl"] || nil,
        "verified" => c["verified"] == true,
        "displayOnProfile" => c["displayOnProfile"] != false,
        "displayStatus" => c["displayStatus"] != false,
        "connectedAt" => c["connectedAt"] || nil
      }
    end)
  end

  def build_normalized_profile_payload(r, widgets, fallback_avatar, identity \\ nil) do
    raw_profile_avatar = r && r["avatar_url"]

    final_avatar =
      if raw_profile_avatar && not String.contains?(to_string(raw_profile_avatar), "logo."),
        do: raw_profile_avatar,
        else: fallback_avatar || nil

    widgets = if is_map(widgets), do: widgets, else: %{}

    %{}
    |> then(fn map ->
      if identity && identity["name"],
        do: Map.put(map, "displayName", identity["name"]),
        else: map
    end)
    |> then(fn map ->
      if identity && identity["username"],
        do: Map.put(map, "username", identity["username"]),
        else: map
    end)
    |> Map.put("bio", (r && r["bio"]) || "")
    |> Map.put("pronouns", (r && r["pronouns"]) || "")
    |> Map.put("bannerColor", (r && r["banner_color"]) || "#5c4d44")
    |> Map.put("bannerUrl", r && r["banner_url"])
    |> Map.put("avatarUrl", final_avatar)
    |> Map.put("avatarDecoration", widgets["avatarDecoration"] || "none")
    |> Map.put("statusThought", (r && r["status_thought"]) || "")
    |> Map.put("customStatus", widgets["customStatus"])
    |> Map.put("phoneNumber", widgets["phoneNumber"] || "")
    |> Map.put("widgets", widgets)
    |> Map.put("nameplate", widgets["nameplate"] || "none")
    |> Map.put("profileFrame", widgets["profileFrame"] || "none")
    |> Map.put("profileEffect", widgets["profileEffect"] || "none")
    |> Map.put("theme", widgets["profileTheme"] || widgets["theme"] || "teal")
    |> Map.put("displayNameStyle", widgets["displayNameStyle"] || "default")
    |> Map.put("createdAt", r && r["created_at"])
  end

  def load_profile_payload(user_id) do
    row =
      case Db.query("SELECT * FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1", [user_id]) do
        {:ok, [r | _]} -> r
        _ -> nil
      end

    widgets = parse_json(row && row["widgets"], %{})
    identity = AnticeilChatApi.Features.Community.Engine.Users.get_profile(user_id)
    build_normalized_profile_payload(row, widgets, identity["avatar"], identity)
  end

  def persist_full(user_id, fields) do
    fields = if is_map(fields), do: fields, else: %{}
    has = fn key -> Map.has_key?(fields, key) end
    val = fn key -> fields[key] end

    display_name_provided = has.(:displayName) or has.(:name)
    resolved_display_name = if has.(:displayName), do: val.(:displayName), else: val.(:name)
    banner_provided = has.(:bannerUrl)
    avatar_provided = has.(:avatarUrl)
    bio_provided = has.(:bio)
    pronouns_provided = has.(:pronouns)
    banner_color_provided = has.(:bannerColor)
    status_thought_provided = has.(:statusThought)
    custom_status_provided = has.(:customStatus)
    phone_provided = has.(:phoneNumber)

    style_provided =
      Enum.any?(
        [:nameplate, :profileFrame, :profileEffect, :avatarDecoration, :theme, :displayNameStyle],
        &has.(&1)
      ) or custom_status_provided

    existing_widgets =
      if not has.(:widgets) or phone_provided or style_provided do
        case Db.query("SELECT widgets FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1", [
               user_id
             ]) do
          {:ok, [r | _]} -> parse_json(r["widgets"], %{})
          _ -> %{}
        end
      else
        %{}
      end

    kv_old_profile = AnticeilChatApi.Core.Kv.get("user_profile_kv_#{user_id}", nil)

    existing_widgets =
      if is_map(kv_old_profile) and is_map(kv_old_profile["widgets"]) and
           map_size(existing_widgets) == 0,
         do: kv_old_profile["widgets"],
         else: existing_widgets

    merged_widgets =
      if is_map(val.(:widgets)),
        do: Map.merge(existing_widgets, val.(:widgets)),
        else: existing_widgets

    merged_widgets =
      merged_widgets
      |> then(fn w ->
        if phone_provided,
          do: Map.put(w, "phoneNumber", String.trim(to_string(val.(:phoneNumber) || ""))),
          else: w
      end)
      |> then(fn w ->
        if custom_status_provided, do: Map.put(w, "customStatus", val.(:customStatus)), else: w
      end)
      |> then(fn w ->
        if has.(:nameplate), do: Map.put(w, "nameplate", val.(:nameplate)), else: w
      end)
      |> then(fn w ->
        if has.(:profileFrame), do: Map.put(w, "profileFrame", val.(:profileFrame)), else: w
      end)
      |> then(fn w ->
        if has.(:profileEffect), do: Map.put(w, "profileEffect", val.(:profileEffect)), else: w
      end)
      |> then(fn w ->
        if has.(:avatarDecoration),
          do: Map.put(w, "avatarDecoration", val.(:avatarDecoration)),
          else: w
      end)
      |> then(fn w -> if has.(:theme), do: Map.put(w, "profileTheme", val.(:theme)), else: w end)
      |> then(fn w ->
        if has.(:displayNameStyle),
          do: Map.put(w, "displayNameStyle", val.(:displayNameStyle)),
          else: w
      end)

    if is_list(merged_widgets["wishlist"]) do
      AnticeilChatApi.Core.Kv.set(
        "community_shop_wishlist_#{user_id}",
        merged_widgets["wishlist"]
      )
    end

    widgets_provided = has.(:widgets) or phone_provided or style_provided

    Db.query(
      """
      INSERT INTO anticeil_user_profiles (user_id, bio, pronouns, banner_color, banner_url, avatar_url, status_thought, widgets, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
      ON CONFLICT (user_id) DO UPDATE SET
          bio = CASE WHEN $11 = true THEN $2 ELSE anticeil_user_profiles.bio END,
          pronouns = CASE WHEN $12 = true THEN $3 ELSE anticeil_user_profiles.pronouns END,
          banner_color = CASE WHEN $13 = true THEN $4 ELSE anticeil_user_profiles.banner_color END,
          banner_url = CASE WHEN $9 = true THEN $5 ELSE anticeil_user_profiles.banner_url END,
          avatar_url = CASE WHEN $10 = true THEN $6 ELSE anticeil_user_profiles.avatar_url END,
          status_thought = CASE WHEN $14 = true THEN $7 ELSE anticeil_user_profiles.status_thought END,
          widgets = CASE WHEN $15 = true AND $8::jsonb IS NOT NULL THEN $8::jsonb ELSE anticeil_user_profiles.widgets END,
          updated_at = NOW()
      """,
      [
        user_id,
        if(bio_provided, do: val.(:bio), else: ""),
        if(pronouns_provided, do: val.(:pronouns), else: ""),
        val.(:bannerColor) || "#5c4d44",
        val.(:bannerUrl) || nil,
        val.(:avatarUrl) || nil,
        if(status_thought_provided, do: val.(:statusThought), else: ""),
        Jason.encode!(merged_widgets),
        banner_provided,
        avatar_provided,
        bio_provided,
        pronouns_provided,
        banner_color_provided,
        status_thought_provided,
        widgets_provided
      ]
    )

    if avatar_provided and val.(:avatarUrl) not in [nil, ""] do
      Db.query(
        """
        UPDATE "user_identity"
        SET "imageUrl" = $1
        WHERE id = (SELECT "identityId" FROM "user" WHERE id = $2 LIMIT 1)
        """,
        [val.(:avatarUrl), user_id]
      )
    end

    base =
      if is_map(kv_old_profile) do
        kv_old_profile
      else
        %{
          "bio" => "",
          "pronouns" => "",
          "bannerColor" => "#5c4d44",
          "bannerUrl" => nil,
          "avatarUrl" => nil,
          "statusThought" => "",
          "phoneNumber" => "",
          "widgets" => %{"showActivity" => true, "showConnections" => true},
          "nameplate" => "none",
          "profileFrame" => "none",
          "profileEffect" => "none",
          "avatarDecoration" => "none",
          "theme" => "teal",
          "displayNameStyle" => "default"
        }
      end

    updated_kv =
      base
      |> then(fn m ->
        if display_name_provided, do: Map.put(m, "displayName", resolved_display_name), else: m
      end)
      |> then(fn m -> if bio_provided, do: Map.put(m, "bio", val.(:bio)), else: m end)
      |> then(fn m ->
        if pronouns_provided, do: Map.put(m, "pronouns", val.(:pronouns)), else: m
      end)
      |> then(fn m ->
        if banner_color_provided, do: Map.put(m, "bannerColor", val.(:bannerColor)), else: m
      end)
      |> then(fn m ->
        if banner_provided, do: Map.put(m, "bannerUrl", val.(:bannerUrl)), else: m
      end)
      |> then(fn m ->
        if avatar_provided, do: Map.put(m, "avatarUrl", val.(:avatarUrl)), else: m
      end)
      |> then(fn m ->
        if status_thought_provided, do: Map.put(m, "statusThought", val.(:statusThought)), else: m
      end)
      |> then(fn m ->
        if custom_status_provided, do: Map.put(m, "customStatus", val.(:customStatus)), else: m
      end)
      |> Map.put("widgets", merged_widgets)
      |> Map.put("phoneNumber", merged_widgets["phoneNumber"] || "")
      |> Map.put("nameplate", merged_widgets["nameplate"] || "none")
      |> Map.put("profileFrame", merged_widgets["profileFrame"] || "none")
      |> Map.put("profileEffect", merged_widgets["profileEffect"] || "none")
      |> Map.put("avatarDecoration", merged_widgets["avatarDecoration"] || "none")
      |> Map.put("theme", merged_widgets["profileTheme"] || merged_widgets["theme"] || "teal")
      |> Map.put("displayNameStyle", merged_widgets["displayNameStyle"] || "default")

    AnticeilChatApi.Core.Kv.set("user_profile_kv_#{user_id}", updated_kv)
    load_profile_payload(user_id)
  end
end
