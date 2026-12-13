defmodule Anticeil.Features.Community.CreatorIntegration.Sync do
  alias Anticeil.Features.Community.CreatorIntegration.Save
  alias Anticeil.Features.Community.CreatorIntegration.Store
  alias Anticeil.Features.Community.CreatorIntegration.SyncEmotes
  alias Anticeil.Features.Community.CreatorIntegration.SyncRoles

  def sync_creator_integration(hub_id, provider, body \\ %{}, actor_name \\ nil, opts \\ %{}) do
    all_integrations = Store.get_hub_integrations_record(hub_id)
    config = all_integrations[provider]

    if (not is_map(config) or config["connected"] != true) and
         (body["channelUrl"] || body["accountName"] || body["channelName"]) do
      case Save.save_creator_integration(hub_id, provider, body, actor_name, opts) do
        {:ok, saved} ->
          do_sync_creator_integration(
            hub_id,
            provider,
            body,
            actor_name,
            saved.integrations,
            saved.integration
          )

        {:error, status, error} ->
          {:error, status, error}
      end
    else
      do_sync_creator_integration(hub_id, provider, body, actor_name, all_integrations, config)
    end
  end

  defp do_sync_creator_integration(hub_id, provider, body, actor_name, all_integrations, config) do
    if not is_map(config) or config["connected"] != true do
      label = if provider == "twitch", do: "Twitch", else: "YouTube"
      {:error, 400, "Integrasi #{label} belum dihubungkan ke Colony ini."}
    else
      role_result =
        SyncRoles.ensure_creator_role(
          hub_id,
          provider,
          body["roleId"] || config["roleId"],
          body["roleName"] || config["roleName"],
          actor_name
        )

      {:ok, role_info} = role_result

      member_roles = SyncRoles.list_colony_member_roles_map(hub_id)

      grace_days =
        Save.to_int(body["gracePeriodDays"] || config["gracePeriodDays"] || 7) |> max(1)

      grace_ms = grace_days * 24 * 60 * 60 * 1000

      grace_map =
        case config["graceTracker"] do
          %{} = map -> map
          _ -> %{}
        end

      {matched_ids, grace_map} =
        Enum.reduce(member_roles, {[], grace_map}, fn {user_id, current_role}, {matched, grace} ->
          if user_id in [nil, ""] or String.starts_with?(user_id, "bot_") do
            {matched, grace}
          else
            user_connectors = Anticeil.Core.Kv.get("community_connectors_#{user_id}", [])

            has_connector =
              is_list(user_connectors) and
                Enum.any?(user_connectors, fn c ->
                  platform =
                    String.downcase(
                      to_string(c["platformId"] || c["provider"] || c["platform"] || "")
                    )

                  platform == provider and c["revoked"] != true and c["verified"] != false
                end)

            if has_connector do
              grace = Map.delete(grace, user_id)

              if current_role not in ["owner", "admin", role_info.id] do
                SyncRoles.assign_member_role_dual(hub_id, user_id, role_info.id)
              end

              {matched ++ [user_id], grace}
            else
              if current_role == role_info.id do
                case grace[user_id] do
                  nil ->
                    {matched, Map.put(grace, user_id, Anticeil.Core.Time.now_iso())}

                  lost_at ->
                    if System.system_time(:millisecond) -
                         Anticeil.Core.Time.parse_ms(lost_at) >= grace_ms do
                      SyncRoles.assign_member_role_dual(hub_id, user_id, "member")
                      {matched, Map.delete(grace, user_id)}
                    else
                      {matched, grace}
                    end
                end
              else
                {matched, grace}
              end
            end
          end
        end)

      should_sync_emotes =
        provider == "twitch" and
          if Map.has_key?(body, "syncEmotes"),
            do: body["syncEmotes"] == true,
            else: config["syncEmotes"] == true

      added_emotes =
        if should_sync_emotes do
          SyncEmotes.sync_twitch_custom_emotes(
            hub_id,
            config["accountName"] || "",
            config["channelUrl"] || "",
            body["customEmotes"],
            body["skipPublicLookup"] == true
          )
        else
          []
        end

      total_emojis =
        case Anticeil.Core.Db.query(
               "SELECT COUNT(*)::int AS cnt FROM anticeil_community_server_emojis WHERE hub_id = $1",
               [
                 hub_id
               ]
             ) do
          {:ok, [row | _]} ->
            Save.to_int(row["cnt"])

          _ ->
            case Anticeil.Core.Kv.get("colony_emojis_#{hub_id}", []) do
              list when is_list(list) -> length(list)
              _ -> 0
            end
        end

      now_iso = Anticeil.Core.Time.now_iso()

      next_config =
        config
        |> Map.put("roleId", role_info.id)
        |> Map.put("roleName", role_info.name)
        |> Map.put("gracePeriodDays", grace_days)
        |> Map.put("syncEmotes", if(provider == "twitch", do: should_sync_emotes, else: nil))
        |> Map.put(
          "notificationChannelId",
          if(Map.has_key?(body, "notificationChannelId"),
            do: body["notificationChannelId"],
            else: config["notificationChannelId"]
          )
        )
        |> Map.put("syncedMembersCount", length(matched_ids))
        |> Map.put("syncedEmotesCount", total_emojis)
        |> Map.put("lastSyncedAt", now_iso)
        |> Map.put("updatedAt", now_iso)
        |> Map.put("graceTracker", grace_map)

      next_all = Map.put(all_integrations, provider, next_config)
      Store.persist_hub_integrations_record(hub_id, next_all)

      Anticeil.Features.Community.Audit.record_colony_audit_log(%{
        hubId: hub_id,
        action: "CREATOR_INTEGRATION_SYNCED",
        actorName: actor_name || "Admin",
        targetName: role_info.name,
        details: %{
          "provider" => provider,
          "roleId" => role_info.id,
          "syncedMembersCount" => length(matched_ids),
          "addedEmotesCount" => length(added_emotes)
        }
      })

      {:ok,
       %{
         provider: provider,
         role: role_info,
         integration: next_config,
         integrations: next_all,
         syncedMembersCount: length(matched_ids),
         matchedMemberIds: matched_ids,
         syncedEmotesCount: length(added_emotes),
         addedEmotes: added_emotes
       }}
    end
  end
end
