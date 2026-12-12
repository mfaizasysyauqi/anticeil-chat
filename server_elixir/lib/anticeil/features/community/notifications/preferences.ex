defmodule AnticeilChatApi.Features.Community.Notifications.Preferences do
  alias AnticeilChatApi.Core.{Db, Kv, Time}

  @default_settings %{
    "enableDesktopNotifications" => true,
    "enableTaskbarFlashing" => true,
    "notifyStreaming" => true,
    "notifyAnniversary" => true,
    "notifyFriendsOnline" => true,
    "notifyProfileUpdates" => true,
    "notifyReactions" => "all",
    "soundNewMessage" => true,
    "soundCurrentChannel" => false,
    "soundIncomingRing" => true,
    "disableAllSounds" => false,
    "enableUnreadBadges" => true,
    "emailCommunication" => true,
    "emailSocial" => true,
    "emailAnnouncements" => false,
    "emailTips" => false,
    "emailRecommendations" => false,
    "mobileTimeout" => "10m",
    "ttsNotifications" => "never",
    "allowTtsCommand" => true
  }

  def default_notification_settings, do: @default_settings

  def is_mute_still_active(is_muted, muted_until) do
    cond do
      is_muted != true ->
        false

      muted_until in [nil, ""] ->
        true

      true ->
        ms = Time.parse_ms(muted_until)
        ms == 0 or ms > System.system_time(:millisecond)
    end
  end

  def get_user_notification_settings(user_id) do
    if user_id in [nil, ""] do
      @default_settings
    else
      from_db =
        case Db.query("SELECT settings FROM anticeil_user_settings WHERE user_id = $1 LIMIT 1", [
               user_id
             ]) do
          {:ok, [row | _]} ->
            settings = parse_json(row["settings"])

            case settings["notifications"] do
              %{} = notifications -> Map.merge(@default_settings, stringify_keys(notifications))
              _ -> nil
            end

          _ ->
            nil
        end

      from_db ||
        case Kv.get("user_settings_kv_#{user_id}", nil) do
          %{} = kv_saved ->
            case kv_saved["notifications"] do
              %{} = notifications -> Map.merge(@default_settings, stringify_keys(notifications))
              _ -> @default_settings
            end

          _ ->
            @default_settings
        end
    end
  end

  def get_channel_notification_pref(user_id, channel_id) do
    fallback = %{
      "channelId" => channel_id,
      "userId" => user_id,
      "level" => "all",
      "isMuted" => false,
      "muteDuration" => nil,
      "mutedUntil" => nil
    }

    if user_id in [nil, ""] or channel_id in [nil, ""] do
      fallback
    else
      from_db =
        case Db.query(
               "SELECT * FROM anticeil_channel_notifications WHERE user_id = $1 AND channel_id = $2",
               [
                 user_id,
                 channel_id
               ]
             ) do
          {:ok, [r | _]} ->
            muted_until = Time.to_js_iso(r["muted_until"])

            %{
              "channelId" => r["channel_id"],
              "userId" => r["user_id"],
              "level" => r["level"] || "all",
              "isMuted" => is_mute_still_active(r["is_muted"], muted_until),
              "muteDuration" => r["mute_duration"] || nil,
              "mutedUntil" => muted_until
            }

          _ ->
            nil
        end

      from_db ||
        case Kv.get("channel_notifications_#{user_id}_#{channel_id}", nil) do
          %{} = kv_pref ->
            muted_until = kv_pref["mutedUntil"] || nil

            fallback
            |> Map.merge(stringify_keys(kv_pref))
            |> Map.put("channelId", channel_id)
            |> Map.put("userId", user_id)
            |> Map.put("isMuted", is_mute_still_active(kv_pref["isMuted"], muted_until))
            |> Map.put("mutedUntil", muted_until)

          _ ->
            fallback
        end
    end
  end

  def resolve_colony_default_notif_level(colony_id) do
    if colony_id in [nil, "", "anticeil"] do
      "all"
    else
      from_db =
        case Db.query(
               "SELECT engagement_settings FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
               [
                 colony_id
               ]
             ) do
          {:ok, [row | _]} ->
            engagement = parse_json(row["engagement_settings"])
            if is_map(engagement), do: engagement["defaultNotifications"], else: nil

          _ ->
            nil
        end

      case from_db do
        "mentions" ->
          "mentions"

        "all" ->
          "all"

        _ ->
          case Kv.get("colony_hubs_kv", []) do
            hubs when is_list(hubs) ->
              hub = Enum.find(hubs, &(is_map(&1) and &1["id"] == colony_id))
              engagement = hub && hub["engagementSettings"]

              if is_map(engagement) and engagement["defaultNotifications"] == "mentions",
                do: "mentions",
                else: "all"

            _ ->
              "all"
          end
      end
    end
  end

  def get_colony_notification_pref(user_id, colony_id, default_level \\ "all") do
    fallback = %{
      "colonyId" => colony_id,
      "userId" => user_id,
      "level" => default_level,
      "isMuted" => false,
      "muteDuration" => nil,
      "mutedUntil" => nil,
      "suppressEveryone" => false,
      "suppressRoles" => false
    }

    if user_id in [nil, ""] or colony_id in [nil, ""] do
      fallback
      |> Map.put("defaultNotifications", default_level)
      |> Map.put("isDefaultInherited", true)
    else
      case Kv.get("colony_notifications_#{user_id}_#{colony_id}", nil) do
        %{} = kv_pref ->
          muted_until = kv_pref["mutedUntil"] || nil

          fallback
          |> Map.merge(stringify_keys(kv_pref))
          |> Map.put("colonyId", colony_id)
          |> Map.put("userId", user_id)
          |> Map.put("level", kv_pref["level"] || default_level)
          |> Map.put("isMuted", is_mute_still_active(kv_pref["isMuted"], muted_until))
          |> Map.put("mutedUntil", muted_until)
          |> Map.put("defaultNotifications", default_level)
          |> Map.put("isDefaultInherited", kv_pref["level"] in [nil, ""])

        _ ->
          fallback
          |> Map.put("defaultNotifications", default_level)
          |> Map.put("isDefaultInherited", true)
      end
    end
  end

  def should_deliver_notification(params) do
    target_user_id = params.targetUserId
    type = params.type
    channel_id = params[:channelId]
    colony_id = params[:colonyId]
    is_mention = params[:isMention] == true
    is_everyone = params[:isEveryone] == true
    is_role_mention = params[:isRoleMention] == true
    message_owner_id = params[:messageOwnerId]

    settings = get_user_notification_settings(target_user_id)

    early_false =
      cond do
        type == "reaction" ->
          settings["notifyReactions"] == "never" or
            (settings["notifyReactions"] == "my-messages" and message_owner_id not in [nil, ""] and
               message_owner_id != target_user_id)

        type == "stream_started" and settings["notifyStreaming"] == false ->
          true

        type == "friend_anniversary" and settings["notifyAnniversary"] == false ->
          true

        type == "friend_online" and settings["notifyFriendsOnline"] == false ->
          true

        type == "friend_profile_update" and settings["notifyProfileUpdates"] == false ->
          true

        true ->
          false
      end

    if early_false do
      false
    else
      colony_allowed =
        if colony_id not in [nil, ""] do
          default_level = resolve_colony_default_notif_level(colony_id)
          col_pref = get_colony_notification_pref(target_user_id, colony_id, default_level)

          cond do
            col_pref["suppressEveryone"] == true and is_everyone and not is_mention -> false
            col_pref["suppressRoles"] == true and is_role_mention and not is_mention -> false
            col_pref["level"] == "nothing" -> false
            col_pref["level"] == "mentions" and type == "message" and not is_mention -> false
            col_pref["isMuted"] == true and not is_mention and type != "reply" -> false
            true -> true
          end
        else
          true
        end

      if not colony_allowed do
        false
      else
        if channel_id not in [nil, ""] do
          ch_pref = get_channel_notification_pref(target_user_id, channel_id)

          not (ch_pref["level"] == "nothing" or
                 (ch_pref["level"] == "mentions" and type == "message" and not is_mention) or
                 (ch_pref["isMuted"] == true and not is_mention and type != "reply"))
        else
          true
        end
      end
    end
  end

  def set_channel_notification_pref(user_id, channel_id, payload) do
    normalized = %{
      "channelId" => channel_id,
      "userId" => user_id,
      "level" => payload["level"] || "all",
      "isMuted" => payload["isMuted"] == true,
      "muteDuration" => payload["muteDuration"],
      "mutedUntil" => payload["mutedUntil"]
    }

    Db.query(
      """
      INSERT INTO anticeil_channel_notifications (user_id, channel_id, level, is_muted, mute_duration, muted_until, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6::timestamptz, NOW())
      ON CONFLICT (user_id, channel_id) DO UPDATE SET
        level = EXCLUDED.level,
        is_muted = EXCLUDED.is_muted,
        mute_duration = EXCLUDED.mute_duration,
        muted_until = EXCLUDED.muted_until,
        updated_at = NOW()
      """,
      [
        user_id,
        channel_id,
        normalized["level"],
        normalized["isMuted"],
        normalized["muteDuration"],
        to_db_time(normalized["mutedUntil"])
      ]
    )

    Kv.set("channel_notifications_#{user_id}_#{channel_id}", normalized)
    Map.put(normalized, "success", true)
  end

  def set_colony_notification_pref(user_id, colony_id, payload) do
    existing = get_colony_notification_pref(user_id, colony_id)

    normalized = %{
      "colonyId" => colony_id,
      "userId" => user_id,
      "level" => payload["level"] || existing["level"] || "all",
      "isMuted" =>
        if(Map.has_key?(payload, "isMuted"),
          do: payload["isMuted"] == true,
          else: existing["isMuted"]
        ),
      "muteDuration" =>
        if(Map.has_key?(payload, "muteDuration"),
          do: payload["muteDuration"],
          else: existing["muteDuration"]
        ),
      "mutedUntil" =>
        if(Map.has_key?(payload, "mutedUntil"),
          do: payload["mutedUntil"],
          else: existing["mutedUntil"]
        ),
      "suppressEveryone" =>
        if(Map.has_key?(payload, "suppressEveryone"),
          do: payload["suppressEveryone"] == true,
          else: existing["suppressEveryone"]
        ),
      "suppressRoles" =>
        if(Map.has_key?(payload, "suppressRoles"),
          do: payload["suppressRoles"] == true,
          else: existing["suppressRoles"]
        )
    }

    Kv.set("colony_notifications_#{user_id}_#{colony_id}", normalized)
    Map.put(normalized, "success", true)
  end

  defp parse_json(value) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> %{}
    end
  end

  defp parse_json(value) when is_map(value), do: value
  defp parse_json(_), do: %{}
  defp to_db_time(nil), do: nil
  defp to_db_time(%DateTime{} = value), do: value

  defp to_db_time(value) do
    case DateTime.from_iso8601(to_string(value)) do
      {:ok, dt, _} -> dt
      _ -> nil
    end
  end

  defp stringify_keys(map) when is_map(map) do
    Map.new(map, fn {key, value} -> {to_string(key), value} end)
  end
end
