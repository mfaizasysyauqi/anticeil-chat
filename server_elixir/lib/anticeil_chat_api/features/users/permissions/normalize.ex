defmodule AnticeilChatApi.Features.Users.Permissions.Normalize do
  alias AnticeilChatApi.Features.Users.Permissions.Types

  def normalize_permissions_settings(raw_perms, raw_privacy \\ nil) do
    p = if is_map(raw_perms), do: raw_perms, else: %{}
    priv = if is_map(raw_privacy), do: raw_privacy, else: %{}

    raw_overrides =
      case Types.get_field(p, :colonyDmOverrides) do
        %{} = overrides -> overrides
        _ -> %{}
      end

    clean_overrides =
      raw_overrides
      |> Enum.reduce(%{}, fn {hub_id, value}, acc ->
        if is_boolean(value) and hub_id not in [nil, ""],
          do: Map.put(acc, to_string(hub_id), value),
          else: acc
      end)

    mature_in = nested(p, :contentFilterSettings, :mature)
    graphic_in = nested(p, :contentFilterSettings, :graphic)

    fr_in =
      case Types.get_field(p, :allowFriendRequestsFrom) do
        %{} = value -> value
        _ -> Types.get_field(priv, :allowFriendRequestsFrom) || %{}
      end

    %{
      contentFilterTab:
        if(Types.get_field(p, :contentFilterTab) == "graphic", do: "graphic", else: "mature"),
      contentFilterSettings: %{
        mature: %{
          friends: normalize_filter_level(Types.get_field(mature_in, :friends), "show"),
          others: normalize_filter_level(Types.get_field(mature_in, :others), "block"),
          server: normalize_filter_level(Types.get_field(mature_in, :server), "show")
        },
        graphic: %{
          friends: normalize_filter_level(Types.get_field(graphic_in, :friends), "show"),
          others: normalize_filter_level(Types.get_field(graphic_in, :others), "block"),
          server: normalize_filter_level(Types.get_field(graphic_in, :server), "show")
        }
      },
      allowAgeRestrictedCommands: !!Types.get_field(p, :allowAgeRestrictedCommands),
      allowAgeRestrictedIos: !!Types.get_field(p, :allowAgeRestrictedIos),
      spamFilterOption:
        case Types.get_field(p, :spamFilterOption) do
          value when value in ["all", "none", "non-friends"] -> value
          _ -> "non-friends"
        end,
      enableMessageRequests: bool_or_default(p, :enableMessageRequests, true),
      showPersonalizedFriendRequests: bool_or_default(p, :showPersonalizedFriendRequests, true),
      allowGameDmsAndInvites: bool_or_default(p, :allowGameDmsAndInvites, true),
      gameDmsVisibility:
        case Types.get_field(p, :gameDmsVisibility) do
          value when value in ["game-players", "none"] -> value
          _ -> "all"
        end,
      allowDmsFromServerMembers:
        cond do
          Types.present_field(p, :allowDmsFromServerMembers) ->
            !!Types.get_field(p, :allowDmsFromServerMembers)

          Types.present_field(priv, :allowDmsFromServerMembers) ->
            !!Types.get_field(priv, :allowDmsFromServerMembers)

          true ->
            true
        end,
      colonyDmOverrides: clean_overrides,
      allowFriendRequestsFrom: %{
        everyone: bool_or_default(fr_in, :everyone, true),
        friendsOfFriends: bool_or_default(fr_in, :friendsOfFriends, true),
        serverMembers: bool_or_default(fr_in, :serverMembers, true)
      }
    }
  end

  def normalize_privacy_settings(raw_privacy, raw_perms \\ nil) do
    priv = if is_map(raw_privacy), do: raw_privacy, else: %{}

    fr =
      (raw_perms && Types.get_field(raw_perms, :allowFriendRequestsFrom)) ||
        Types.get_field(priv, :allowFriendRequestsFrom) || %{}

    %{
      safeDirectMessaging:
        case Types.get_field(priv, :safeDirectMessaging) do
          value when value in ["friends", "none"] -> value
          _ -> "safe"
        end,
      allowDmsFromServerMembers:
        cond do
          raw_perms && Types.present_field(raw_perms, :allowDmsFromServerMembers) ->
            !!Types.get_field(raw_perms, :allowDmsFromServerMembers)

          Types.present_field(priv, :allowDmsFromServerMembers) ->
            !!Types.get_field(priv, :allowDmsFromServerMembers)

          true ->
            true
        end,
      allowFriendRequestsFrom: %{
        everyone: bool_or_default(fr, :everyone, true),
        friendsOfFriends: bool_or_default(fr, :friendsOfFriends, true),
        serverMembers: bool_or_default(fr, :serverMembers, true)
      },
      useDataForImprovement: bool_or_default(priv, :useDataForImprovement, true),
      useDataForPersonalization: bool_or_default(priv, :useDataForPersonalization, true),
      voiceE2eeEnabled: bool_or_default(priv, :voiceE2eeEnabled, true),
      profileVisibility:
        case Types.get_field(priv, :profileVisibility) do
          value when value in ["friends", "colonies"] -> value
          _ -> "everyone"
        end,
      showConnectedAccounts: bool_or_default(priv, :showConnectedAccounts, true),
      showProfileActivity: bool_or_default(priv, :showProfileActivity, true),
      hideEmailAndPhone: !!Types.get_field(priv, :hideEmailAndPhone),
      hideAgeRestrictedOnIos: !!Types.get_field(priv, :hideAgeRestrictedOnIos),
      explicitMediaFilter:
        case Types.get_field(priv, :explicitMediaFilter) do
          value when value in ["block", "show"] -> value
          _ -> "blur"
        end,
      dmSpamFilter:
        case Types.get_field(priv, :dmSpamFilter) do
          value when value in ["all", "none"] -> value
          _ -> "friends"
        end,
      allowAgeRestrictedServers: !!Types.get_field(priv, :allowAgeRestrictedServers),
      useVoiceForImprovement: bool_or_default(priv, :useVoiceForImprovement, true)
    }
  end

  def normalize_activity_privacy_settings(raw_activity_privacy) do
    ap = if is_map(raw_activity_privacy), do: raw_activity_privacy, else: %{}

    %{
      shareMyActivity: bool_or_default(ap, :shareMyActivity, true),
      shareWhenOnline: bool_or_default(ap, :shareWhenOnline, true),
      shareWhenStreaming: bool_or_default(ap, :shareWhenStreaming, true),
      shareServerScope:
        case Types.get_field(ap, :shareServerScope) do
          value when value in ["small", "none"] -> value
          _ -> "all"
        end,
      allowFriendsJoinGame: bool_or_default(ap, :allowFriendsJoinGame, true),
      allowVoiceParticipantsJoinGame: bool_or_default(ap, :allowVoiceParticipantsJoinGame, true),
      colonyPrivacyMap: normalize_boolean_record(Types.get_field(ap, :colonyPrivacyMap)),
      activityJoinOverrides: normalize_boolean_record(Types.get_field(ap, :activityJoinOverrides))
    }
  end

  defp normalize_boolean_record(raw) when is_map(raw) do
    Enum.reduce(raw, %{}, fn {key, value}, acc ->
      if key not in [nil, ""] and is_boolean(value), do: Map.put(acc, key, value), else: acc
    end)
  end

  defp normalize_boolean_record(_), do: %{}

  defp normalize_filter_level(value, fallback) do
    if value in ["show", "blur", "block"], do: value, else: fallback
  end

  defp bool_or_default(map, key, default) do
    if Types.present_field(map, key), do: !!Types.get_field(map, key), else: default
  end

  defp nested(map, section, key) do
    case Types.get_field(map, section) do
      %{} = inner -> Types.get_field(inner, key) || %{}
      _ -> %{}
    end
  end
end
