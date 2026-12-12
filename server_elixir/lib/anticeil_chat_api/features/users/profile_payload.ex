defmodule AnticeilChatApi.Features.Users.ProfilePayload do
  alias AnticeilChatApi.Core.Kv
  alias AnticeilChatApi.Features.Billing.Plans
  alias AnticeilChatApi.Features.Community.Engine.{Connectors, Friends}
  alias AnticeilChatApi.Features.Community.Engine.Users, as: EngineUsers
  alias AnticeilChatApi.Features.Community.Notifications.Dispatch
  alias AnticeilChatApi.Features.Users.Permissions.{Policy, Settings}
  alias AnticeilChatApi.Features.Users.ProfileStore

  def load_user_profile_payload(target_user_id, viewer_id \\ nil) do
    base_payload = build_base_payload(target_user_id)

    if target_user_id in [nil, "", "default-user"] do
      base_payload
    else
      raw_conns = Connectors.load_user_connectors(target_user_id)
      raw_live_activity = Kv.get("community_user_activity_#{target_user_id}", nil)

      clean_conns = ProfileStore.sanitize_public_connections(raw_conns)

      live_activity =
        if is_map(raw_live_activity) and raw_live_activity["hiddenByPrivacy"] != true,
          do: raw_live_activity,
          else: nil

      viewer =
        if viewer_id in [nil, "", "default-user"],
          do: nil,
          else: String.downcase(to_string(viewer_id))

      if viewer == nil or viewer == String.downcase(to_string(target_user_id)) do
        base_payload
        |> Map.put(
          "presence",
          AnticeilChatApi.Features.Community.Engine.State.resolve_public_presence_status(
            target_user_id,
            viewer_id
          )
        )
        |> Map.put("connections", clean_conns)
        |> Map.put("currentActivity", live_activity)
      else
        apply_viewer_privacy(base_payload, target_user_id, viewer_id, clean_conns, live_activity)
      end
    end
  end

  defp build_base_payload(target_user_id) do
    db_payload =
      if target_user_id not in [nil, ""] do
        engine_profile = EngineUsers.get_profile(target_user_id)

        user_avatar =
          case engine_profile["avatar"] do
            avatar when is_binary(avatar) ->
              if String.contains?(avatar, "logo."), do: nil, else: avatar

            _ ->
              nil
          end

        case AnticeilChatApi.Core.Db.query(
               "SELECT * FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1",
               [
                 target_user_id
               ]
             ) do
          {:ok, [r | _]} ->
            widgets =
              case r["widgets"] do
                value when is_binary(value) ->
                  case Jason.decode(value) do
                    {:ok, decoded} when is_map(decoded) -> decoded
                    _ -> %{}
                  end

                value when is_map(value) ->
                  value

                _ ->
                  %{}
              end
              |> sanitize_widgets()

            ProfileStore.build_normalized_profile_payload(r, widgets, user_avatar, engine_profile)

          _ ->
            if user_avatar || engine_profile["id"] do
              ProfileStore.build_normalized_profile_payload(
                %{},
                %{"showActivity" => true, "showConnections" => true},
                user_avatar,
                engine_profile
              )
            end
        end
      end

    case db_payload do
      nil ->
        case if(target_user_id in [nil, ""],
               do: nil,
               else: Kv.get("user_profile_kv_#{target_user_id}", nil)
             ) do
          kv_profile when is_map(kv_profile) ->
            kv_profile
            |> Map.put(
              "customStatus",
              kv_profile["customStatus"] || get_in(kv_profile, ["widgets", "customStatus"])
            )
            |> Map.put(
              "avatarDecoration",
              kv_profile["avatarDecoration"] ||
                get_in(kv_profile, ["widgets", "avatarDecoration"]) || "none"
            )

          _ ->
            ProfileStore.build_normalized_profile_payload(
              %{},
              %{"showActivity" => true, "showConnections" => true},
              nil
            )
        end

      payload ->
        payload
    end
  end

  defp sanitize_widgets(widgets) when is_map(widgets) do
    widgets
    |> then(fn w ->
      favorite = w["favoriteGame"]

      if is_map(favorite) and favorite["title"] in ["Neverness to Everness", "Valorant"] do
        Map.delete(w, "favoriteGame")
      else
        w
      end
    end)
    |> then(fn w ->
      if is_list(w["gamesILike"]),
        do:
          Map.put(
            w,
            "gamesILike",
            Enum.reject(
              w["gamesILike"],
              &(&1 in ["Minecraft", "Valorant", "Neverness to Everness"])
            )
          ),
        else: w
    end)
    |> then(fn w ->
      activity = w["activity"]

      if is_map(activity) and is_binary(activity["title"]) and
           String.contains?(String.downcase(activity["title"]), "neverness"),
         do: Map.delete(w, "activity"),
         else: w
    end)
    |> then(fn w ->
      if is_list(w["wishlist"]),
        do:
          Map.put(
            w,
            "wishlist",
            Enum.reject(w["wishlist"], fn item ->
              is_map(item) and
                String.contains?(
                  String.downcase(to_string(item["title"] || "")),
                  "neverness"
                )
            end)
          ),
        else: w
    end)
  end

  defp apply_viewer_privacy(base_payload, target_user_id, viewer_id, clean_conns, live_activity) do
    rel = Policy.Relationship.evaluate_relationship(viewer_id, target_user_id)
    target_full = Settings.load_user_full_settings(target_user_id)
    privacy = target_full.privacy
    activity_privacy = target_full.activityPrivacy
    widgets = if is_map(base_payload["widgets"]), do: base_payload["widgets"], else: %{}

    can_see_profile = not rel.isBlocked

    can_see_profile =
      cond do
        can_see_profile and privacy.profileVisibility == "friends" ->
          rel.areFriends

        can_see_profile and privacy.profileVisibility == "colonies" ->
          rel.areFriends or rel.sharedColonyIds != []

        true ->
          can_see_profile
      end

    allow_connections =
      can_see_profile and privacy.showConnectedAccounts != false and
        widgets["showConnections"] != false

    allow_activity =
      can_see_profile and privacy.showProfileActivity != false and
        widgets["showActivity"] != false and
        activity_privacy.shareMyActivity != false

    hide_contact = not can_see_profile or privacy.hideEmailAndPhone == true

    if not can_see_profile do
      base_payload
      |> Map.put("bio", "")
      |> Map.put("pronouns", "")
      |> Map.put("statusThought", "")
      |> Map.put("customStatus", nil)
      |> Map.put("phoneNumber", "")
      |> Map.put("hideEmail", true)
      |> Map.put("restrictedByPrivacy", true)
      |> Map.put(
        "presence",
        if(rel.isBlocked,
          do: "offline",
          else:
            AnticeilChatApi.Features.Community.Engine.State.resolve_public_presence_status(
              target_user_id,
              viewer_id
            )
        )
      )
      |> Map.put("connections", [])
      |> Map.put("currentActivity", nil)
      |> Map.put(
        "widgets",
        widgets
        |> Map.put("showConnections", false)
        |> Map.put("showActivity", false)
        |> Map.put("favoriteGame", nil)
        |> Map.put("gamesILike", [])
      )
    else
      base_payload
      |> Map.put("phoneNumber", if(hide_contact, do: "", else: base_payload["phoneNumber"] || ""))
      |> Map.put("hideEmail", hide_contact)
      |> Map.put("restrictedByPrivacy", false)
      |> Map.put(
        "presence",
        AnticeilChatApi.Features.Community.Engine.State.resolve_public_presence_status(
          target_user_id,
          viewer_id
        )
      )
      |> Map.put(
        "connections",
        if(allow_connections,
          do: Enum.filter(clean_conns, &(&1["displayOnProfile"] != false)),
          else: []
        )
      )
      |> Map.put("currentActivity", if(allow_activity, do: live_activity, else: nil))
      |> Map.put(
        "widgets",
        widgets
        |> Map.put("showConnections", allow_connections)
        |> Map.put("showActivity", allow_activity)
        |> then(fn w -> if allow_activity, do: w, else: Map.put(w, "favoriteGame", nil) end)
      )
    end
  end

  def get_user_profile(caller_id, requested_id) do
    target_user_id = if requested_id in [nil, "", "me"], do: caller_id, else: requested_id
    load_user_profile_payload(target_user_id, caller_id)
  end

  def update_user_profile(caller_id, requested_id, body) do
    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED", message: "Autentikasi diperlukan."}}
    else
      if requested_id not in [nil, "", "me", "@me", caller_id] do
        {:error, 403,
         %{error: "FORBIDDEN", message: "Anda hanya dapat memperbarui profil Anda sendiri."}}
      else
        do_update_user_profile(caller_id, body)
      end
    end
  end

  defp do_update_user_profile(caller_id, body) do
    gif_candidates =
      [body["bannerUrl"], body["avatarUrl"]]
      |> Enum.filter(&AnticeilChatApi.Features.Community.Engine.State.is_animated_gif_media/1)

    gif_block =
      if gif_candidates != [] do
        plan_id = Plans.get_effective_user_plan(caller_id)
        has_sub_access = plan_id in ["nectar_boost", "royal_enterprise"]

        if has_sub_access do
          nil
        else
          inventory = Kv.get("community_shop_inventory_#{caller_id}", [])
          inventory = if is_list(inventory), do: inventory, else: []

          owned =
            inventory
            |> Enum.flat_map(fn item ->
              [
                item["animatedUrl"],
                item["gifUrl"],
                item["webpUrl"],
                item["staticFrameSrc"],
                item["staticImageUrl"],
                item["bannerUrl"],
                item["previewIcon"]
              ]
            end)
            |> Enum.filter(&(&1 not in [nil, ""]))
            |> MapSet.new()

          existing = load_user_profile_payload(caller_id)

          owned =
            if existing["bannerUrl"], do: MapSet.put(owned, existing["bannerUrl"]), else: owned

          owned =
            if existing["avatarUrl"], do: MapSet.put(owned, existing["avatarUrl"]), else: owned

          if Enum.any?(gif_candidates, &(not MapSet.member?(owned, &1))) do
            {:error, 403,
             %{
               error: "USER_GIF_REQUIRES_NECTAR",
               message:
                 "Upload avatar/banner animasi (GIF) kustom membutuhkan langganan Nectar/Royal atau item Shop yang sudah dimiliki."
             }}
          end
        end
      end

    case gif_block do
      {:error, status, payload} ->
        {:error, status, payload}

      _ ->
        ProfileStore.persist_full(caller_id, atomize_patch(body))
        notify_friend_profile_update(caller_id, body)
        {:ok, load_user_profile_payload(caller_id, caller_id)}
    end
  end

  defp notify_friend_profile_update(caller_id, body) do
    if caller_id not in [nil, "", "me", "default-user"] do
      actor = EngineUsers.get_profile(caller_id)
      friend_ids = Friends.resolve_accepted_friend_ids(caller_id)

      if friend_ids != [] do
        parts =
          []
          |> then(&if(Map.has_key?(body, "bio"), do: &1 ++ ["bio"], else: &1))
          |> then(&if(Map.has_key?(body, "statusThought"), do: &1 ++ ["status"], else: &1))
          |> then(&if(Map.has_key?(body, "avatarUrl"), do: &1 ++ ["foto profil"], else: &1))
          |> then(
            &if(Map.has_key?(body, "bannerUrl") or Map.has_key?(body, "bannerColor"),
              do: &1 ++ ["spanduk"],
              else: &1
            )
          )

        change_summary = if parts == [], do: "profilnya", else: Enum.join(parts, ", ")

        Dispatch.dispatch_user_notifications(%{
          recipientIds: friend_ids,
          actorId: caller_id,
          actorName: actor["name"],
          actorAvatar: actor["avatar"],
          type: "friend_profile_update",
          title: "Pembaruan Profil #{actor["name"]}",
          summary: "#{actor["name"]} baru saja memperbarui #{change_summary}."
        })
      end
    end
  end

  defp atomize_patch(body) when is_map(body) do
    Enum.reduce(body, %{}, fn {key, value}, acc ->
      case key do
        "displayName" -> Map.put(acc, :displayName, value)
        "name" -> Map.put(acc, :name, value)
        "bio" -> Map.put(acc, :bio, value)
        "pronouns" -> Map.put(acc, :pronouns, value)
        "bannerColor" -> Map.put(acc, :bannerColor, value)
        "bannerUrl" -> Map.put(acc, :bannerUrl, value)
        "avatarUrl" -> Map.put(acc, :avatarUrl, value)
        "statusThought" -> Map.put(acc, :statusThought, value)
        "customStatus" -> Map.put(acc, :customStatus, value)
        "phoneNumber" -> Map.put(acc, :phoneNumber, value)
        "widgets" -> Map.put(acc, :widgets, value)
        "nameplate" -> Map.put(acc, :nameplate, value)
        "profileFrame" -> Map.put(acc, :profileFrame, value)
        "profileEffect" -> Map.put(acc, :profileEffect, value)
        "avatarDecoration" -> Map.put(acc, :avatarDecoration, value)
        "theme" -> Map.put(acc, :theme, value)
        "displayNameStyle" -> Map.put(acc, :displayNameStyle, value)
        _ -> acc
      end
    end)
  end
end
