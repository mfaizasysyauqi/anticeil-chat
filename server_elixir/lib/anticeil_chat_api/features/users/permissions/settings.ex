defmodule AnticeilChatApi.Features.Users.Permissions.Settings do
  alias AnticeilChatApi.Core.{Db, Kv}
  alias AnticeilChatApi.Features.Family.Safeguards
  alias AnticeilChatApi.Features.Users.Permissions.{Normalize, Types}

  def sync_privacy_and_permissions(settings, incoming_patch \\ nil) do
    out = if is_map(settings), do: settings, else: Map.new()
    priv_in_patch = incoming_patch && Types.get_field(incoming_patch, :privacy)
    perm_in_patch = incoming_patch && Types.get_field(incoming_patch, :permissions)

    normalized_perms =
      Normalize.normalize_permissions_settings(
        Types.get_field(out, :permissions),
        Types.get_field(out, :privacy)
      )

    raw_priv =
      case Types.get_field(out, :privacy) do
        %{} = value -> value
        _ -> %{}
      end

    {normalized_perms, raw_priv} =
      cond do
        priv_in_patch && !perm_in_patch ->
          normalized_perms =
            normalized_perms
            |> then(fn perms ->
              if is_boolean(Types.get_field(priv_in_patch, :allowDmsFromServerMembers)),
                do:
                  Map.put(
                    perms,
                    :allowDmsFromServerMembers,
                    Types.get_field(priv_in_patch, :allowDmsFromServerMembers)
                  ),
                else: perms
            end)
            |> then(fn perms ->
              case Types.get_field(priv_in_patch, :allowFriendRequestsFrom) do
                %{} = incoming ->
                  Map.put(
                    perms,
                    :allowFriendRequestsFrom,
                    Map.merge(perms.allowFriendRequestsFrom, incoming)
                  )

                _ ->
                  perms
              end
            end)
            |> then(fn perms ->
              case Types.get_field(priv_in_patch, :dmSpamFilter) do
                nil ->
                  perms

                filter ->
                  Map.put(
                    perms,
                    :spamFilterOption,
                    case filter do
                      "all" -> "all"
                      "none" -> "none"
                      _ -> "non-friends"
                    end
                  )
              end
            end)

          {normalized_perms, raw_priv}

        Types.get_field(perm_in_patch || %{}, :spamFilterOption) &&
            !Types.get_field(priv_in_patch || %{}, :dmSpamFilter) ->
          option = Types.get_field(perm_in_patch, :spamFilterOption)

          next_raw_priv =
            Map.put(
              raw_priv,
              "dmSpamFilter",
              case option do
                "all" -> "all"
                "none" -> "none"
                _ -> "friends"
              end
            )

          {normalized_perms, next_raw_priv}

        true ->
          {normalized_perms, raw_priv}
      end

    normalized_priv = Normalize.normalize_privacy_settings(raw_priv, normalized_perms)

    normalized_activity =
      Normalize.normalize_activity_privacy_settings(Types.get_field(out, :activityPrivacy))

    out
    |> Map.put("permissions", normalized_perms)
    |> Map.put("privacy", normalized_priv)
    |> Map.put("activityPrivacy", normalized_activity)
  end

  def load_user_full_settings(user_id) do
    if user_id in [nil, "", "default-user"] do
      %{
        raw: %{},
        permissions: Types.default_permissions_settings(),
        privacy: Types.default_privacy_settings(),
        activityPrivacy: Types.default_activity_privacy_settings()
      }
    else
      saved =
        case Db.query(
               "SELECT settings FROM anticeil_user_settings WHERE user_id = ANY($1) ORDER BY updated_at DESC LIMIT 1",
               [[user_id]]
             ) do
          {:ok, [row | _]} ->
            case row["settings"] do
              value when is_binary(value) ->
                case Jason.decode(value) do
                  {:ok, decoded} -> decoded
                  _ -> nil
                end

              value ->
                value
            end

          _ ->
            nil
        end

      saved = saved || Kv.get("user_settings_kv_#{user_id}", nil)

      synced = sync_privacy_and_permissions(saved || %{})
      clamped = Safeguards.clamp_user_settings_with_family_safeguards(user_id, synced)
      final = sync_privacy_and_permissions(clamped || %{})

      %{
        raw: final,
        permissions: final["permissions"],
        privacy: final["privacy"],
        activityPrivacy: final["activityPrivacy"]
      }
    end
  end

  def get_user_privacy_and_activity_settings(user_id) do
    full = load_user_full_settings(user_id)

    %{
      permissions: full.permissions,
      privacy: full.privacy,
      activityPrivacy: full.activityPrivacy
    }
  end
end
