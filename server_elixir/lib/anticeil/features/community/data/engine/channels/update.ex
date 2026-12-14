defmodule Anticeil.Features.Community.Engine.Channels.Update do
  alias Anticeil.Core.{Db, Kv}
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Features.Community.Engine.{Bootstrap, DmMembers, Purge}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Engine.Channels.{Create, Format, Meta, Permissions}

  def update_channel(caller_id, channel_id, body) do
    Bootstrap.ensure_tables()
    meta = Meta.resolve_channel_meta(channel_id)

    with :ok <- Permissions.authorize_channel_management(caller_id, meta) do
      name = body["name"]
      description = body["description"]
      type = body["type"]
      is_private = if is_boolean(body["isPrivate"]), do: body["isPrivate"], else: nil
      permission_overwrites = body["permissionOverwrites"]
      category_id = body["categoryId"]
      category_name = body["categoryName"]
      slowmode = body["slowmode"]
      content_visibility = body["contentVisibility"]
      is_announcement = body["isAnnouncement"]
      default_auto_archive_duration = body["defaultAutoArchiveDuration"]
      user_limit = body["userLimit"]
      bitrate = body["bitrate"]
      avatar = body["avatar"]
      icon_url = body["iconUrl"]

      json_overwrites =
        if permission_overwrites != nil, do: Jason.encode!(permission_overwrites), else: nil

      has_avatar_update = Map.has_key?(body, "avatar") or Map.has_key?(body, "iconUrl")
      resolved_avatar = if has_avatar_update, do: avatar || icon_url || "", else: nil

      category_provided = Map.has_key?(body, "categoryId") or Map.has_key?(body, "categoryName")

      resolved_user_limit =
        if Map.has_key?(body, "userLimit") do
          Create.clamp_channel_user_limit(type || "voice", to_number(user_limit)) || 0
        else
          nil
        end

      updated_channel =
        case Db.query(
               """
               UPDATE anticeil_community_channels SET
                   name = COALESCE($1, name),
                   description = COALESCE($2, description),
                   type = COALESCE($3, type),
                   is_private = COALESCE($4, is_private),
                   permission_overwrites = COALESCE($5, permission_overwrites),
                   category_id = CASE WHEN $8::boolean THEN $9 ELSE category_id END,
                   category_name = CASE WHEN $8::boolean THEN $10 ELSE category_name END,
                   slowmode = COALESCE($11, slowmode),
                   content_visibility = COALESCE($12, content_visibility),
                   is_announcement = COALESCE($13, is_announcement),
                   default_auto_archive_duration = COALESCE($14, default_auto_archive_duration),
                   user_limit = COALESCE($15, user_limit),
                   bitrate = COALESCE($16, bitrate),
                   avatar_url = CASE WHEN $17::boolean THEN NULLIF($18::text, '') ELSE avatar_url END,
                   updated_at = NOW()
               WHERE id = $6 AND (platform_id = $7 OR platform_id IS NULL) RETURNING *
               """,
               [
                 name,
                 if(Map.has_key?(body, "description"), do: description, else: nil),
                 type,
                 is_private,
                 json_overwrites,
                 channel_id,
                 State.resolve_platform_id(nil, body, %{}, %{}),
                 category_provided,
                 category_id || nil,
                 category_name || nil,
                 if(is_number(slowmode), do: slowmode, else: nil),
                 content_visibility,
                 if(is_boolean(is_announcement), do: is_announcement, else: nil),
                 if(is_number(default_auto_archive_duration),
                   do: default_auto_archive_duration,
                   else: nil
                 ),
                 resolved_user_limit,
                 if(is_number(bitrate), do: bitrate, else: nil),
                 has_avatar_update,
                 resolved_avatar
               ]
             ) do
          {:ok, [row | _]} -> Format.format_channel_row(row)
          _ -> nil
        end

      updated_channel =
        update_memory_channel(
          channel_id,
          body,
          resolved_user_limit,
          has_avatar_update,
          resolved_avatar,
          updated_channel
        )

      updated_channel =
        updated_channel ||
          Format.format_channel_row(%{
            "id" => channel_id,
            "name" => name || "channel",
            "description" => description || "",
            "category" => "CHANNELS",
            "hub_id" => "anticeil",
            "type" => type || "text",
            "is_private" => is_private == true,
            "is_direct_message" => false,
            "category_id" => category_id,
            "category_name" => category_name,
            "slowmode" => if(is_number(slowmode), do: slowmode, else: 0),
            "content_visibility" => content_visibility || "default",
            "is_announcement" => is_announcement == true or type == "announcement",
            "default_auto_archive_duration" =>
              if(is_number(default_auto_archive_duration),
                do: default_auto_archive_duration,
                else: 1440
              ),
            "user_limit" => resolved_user_limit,
            "bitrate" => if(is_number(bitrate), do: bitrate, else: nil),
            "avatar_url" => resolved_avatar,
            "permission_overwrites" => permission_overwrites || []
          })

      channel_hub_id = updated_channel["hubId"] || "anticeil"

      if channel_hub_id != "anticeil" do
        Audit.record_colony_audit_log(%{
          hubId: channel_hub_id,
          action: "CHANNEL_UPDATED",
          targetName: "##{updated_channel["name"] || channel_id}",
          targetId: channel_id,
          details:
            %{}
            |> then(&if(name, do: Map.put(&1, "name", name), else: &1))
            |> then(
              &if(Map.has_key?(body, "description"),
                do: Map.put(&1, "description", description),
                else: &1
              )
            )
            |> then(
              &if(is_boolean(is_private), do: Map.put(&1, "isPrivate", is_private), else: &1)
            )
            |> then(&if(is_number(slowmode), do: Map.put(&1, "slowmode", slowmode), else: &1))
        })
      end

      if Map.has_key?(body, "dmUserIds") do
        requested_ids = DmMembers.parse(body["dmUserIds"])
        current_ids = DmMembers.load(channel_id)

        member_ids =
          cond do
            current_ids == [] ->
              requested_ids

            to_string(caller_id) in requested_ids ->
              Enum.uniq(current_ids ++ requested_ids)

            true ->
              Enum.reject(current_ids, &(&1 == to_string(caller_id)))
          end

        if member_ids == [] do
          delete_channel(caller_id, channel_id)
        else
          DmMembers.sync(channel_id, member_ids)
          sync_memory_dm_members(channel_id, member_ids)
          updated_channel = Map.put(updated_channel, "dmUserIds", member_ids)

          Kv.set("colony_channels_kv", State.get(:memory_channels))
          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_CHANNEL_UPDATED", updated_channel)
          {:ok, updated_channel}
        end
      else
        Kv.set("colony_channels_kv", State.get(:memory_channels))
        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_CHANNEL_UPDATED", updated_channel)
        {:ok, updated_channel}
      end
    end
  end

  defp sync_memory_dm_members(channel_id, member_ids) do
    State.update(:memory_channels, fn channels ->
      Enum.map(List.wrap(channels), fn channel ->
        if is_map(channel) and channel["id"] == channel_id,
          do: Map.put(channel, "dmUserIds", member_ids),
          else: channel
      end)
    end)
  end

  defp update_memory_channel(
         channel_id,
         body,
         resolved_user_limit,
         has_avatar_update,
         resolved_avatar,
         updated_channel
       ) do
    memory = State.get(:memory_channels) || []
    index = Enum.find_index(memory, &(is_map(&1) and &1["id"] == channel_id))

    if index == nil do
      updated_channel
    else
      current = Enum.at(memory, index)
      category_provided = Map.has_key?(body, "categoryId") or Map.has_key?(body, "categoryName")

      next =
        current
        |> maybe_put("name", body["name"])
        |> maybe_put("description", Map.get(body, "description"))
        |> maybe_put("type", body["type"])
        |> maybe_put("isPrivate", Map.get(body, "isPrivate"))
        |> maybe_put("permissionOverwrites", Map.get(body, "permissionOverwrites"))
        |> then(fn m ->
          if category_provided,
            do:
              m
              |> Map.put("categoryId", body["categoryId"])
              |> Map.put("categoryName", body["categoryName"]),
            else: m
        end)
        |> maybe_put("slowmode", body["slowmode"])
        |> maybe_put("contentVisibility", body["contentVisibility"])
        |> maybe_put("isAnnouncement", Map.get(body, "isAnnouncement"))
        |> maybe_put("defaultAutoArchiveDuration", Map.get(body, "defaultAutoArchiveDuration"))
        |> then(fn m ->
          if resolved_user_limit != nil, do: Map.put(m, "userLimit", resolved_user_limit), else: m
        end)
        |> maybe_put("bitrate", body["bitrate"])
        |> then(fn m ->
          if has_avatar_update,
            do:
              m
              |> Map.put("avatar", blank_to_nil(resolved_avatar))
              |> Map.put("iconUrl", blank_to_nil(resolved_avatar)),
            else: m
        end)

      State.update(:memory_channels, &List.replace_at(&1, index, next))
      updated_channel || Format.format_channel_row(next)
    end
  end

  def delete_channel(caller_id, channel_id) do
    Bootstrap.ensure_tables()
    meta = Meta.resolve_channel_meta(channel_id)

    with :ok <- Permissions.authorize_channel_management(caller_id, meta) do
      Purge.purge_channel(channel_id)

      hub_id = meta && meta.hubId

      if hub_id not in [nil, "", "anticeil"] do
        Audit.record_colony_audit_log(%{
          hubId: hub_id,
          action: "CHANNEL_DELETED",
          targetName: "##{(meta && meta.name) || channel_id}",
          targetId: channel_id
        })
      end

      Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_CHANNEL_DELETED", %{"id" => channel_id})
      {:ok, %{success: true, id: channel_id}}
    end
  end

  defp maybe_put(map, _key, nil), do: map
  defp maybe_put(map, key, value), do: Map.put(map, key, value)

  defp blank_to_nil(nil), do: nil
  defp blank_to_nil(""), do: nil
  defp blank_to_nil(value), do: value

  defp to_number(nil), do: nil
  defp to_number(value) when is_number(value), do: value

  defp to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> nil
    end
  end

  defp to_number(_), do: nil
end
