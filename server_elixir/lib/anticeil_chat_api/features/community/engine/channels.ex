defmodule AnticeilChatApi.Features.Community.Engine.Channels do
  alias AnticeilChatApi.Core.{Db, Kv}
  alias AnticeilChatApi.Features.Community.Audit
  alias AnticeilChatApi.Features.Community.Engine.{Bootstrap, State}
  alias AnticeilChatApi.Features.Community.Moderation.{Messages, Permissions}
  alias AnticeilChatApi.Realtime

  @max_colony_channels 500
  @max_colony_roles 250
  @max_voice_users_mesh 25
  @max_stage_listeners_mesh 100

  def max_colony_channels, do: @max_colony_channels
  def max_colony_roles, do: @max_colony_roles

  def get_channels(hub_id \\ nil) do
    Bootstrap.ensure_tables()
    platform_id = State.resolve_platform_id(nil, %{}, %{}, %{})

    db_rows =
      case Db.query(
             if(hub_id,
               do:
                 "SELECT * FROM anticeil_community_channels WHERE hub_id = $1 ORDER BY created_at ASC",
               else: "SELECT * FROM anticeil_community_channels ORDER BY created_at ASC"
             ),
             if(hub_id, do: [hub_id], else: [])
           ) do
        {:ok, rows} ->
          rows
          |> dedupe_channels()
          |> maybe_seed_default_channels(hub_id, platform_id)

        _ ->
          nil
      end

    case db_rows do
      nil -> memory_channels(hub_id)
      rows -> Enum.map(rows, &format_channel_row/1)
    end
  end

  defp dedupe_channels(rows) do
    {deduped, _seen} =
      Enum.reduce(rows, {[], MapSet.new()}, fn r, {acc, seen} ->
        hub_id = r["hub_id"] || "anticeil"
        resolved_type = resolve_type(r)
        key = "#{hub_id}:#{resolved_type}:#{String.downcase(String.trim(r["name"] || ""))}"

        if MapSet.member?(seen, key) do
          {acc, seen}
        else
          {acc ++ [Map.put(r, "type", resolved_type)], MapSet.put(seen, key)}
        end
      end)

    deduped
  end

  defp maybe_seed_default_channels(rows, hub_id, platform_id) do
    if hub_id not in [nil, "", "anticeil"] do
      server_rows = Enum.filter(rows, &((&1["hub_id"] || "anticeil") == hub_id))

      if server_rows == [] do
        text_channel = %{
          "id" => "ch-#{hub_id}-general",
          "name" => "general",
          "description" => "Saluran obrolan umum",
          "category" => "CHANNELS",
          "hub_id" => hub_id,
          "is_direct_message" => false,
          "platform_id" => platform_id,
          "type" => "text",
          "is_private" => false
        }

        voice_channel = %{
          "id" => "ch-#{hub_id}-voice",
          "name" => "General",
          "description" => "Saluran suara dan video",
          "category" => "CHANNELS",
          "hub_id" => hub_id,
          "is_direct_message" => false,
          "platform_id" => platform_id,
          "type" => "voice",
          "is_private" => false
        }

        Enum.each([text_channel, voice_channel], fn channel ->
          Db.query(
            "INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING",
            [
              channel["id"],
              channel["name"],
              channel["description"],
              channel["category"],
              channel["hub_id"],
              false,
              platform_id,
              channel["type"],
              false
            ]
          )
        end)

        [text_channel | rows] ++ [voice_channel]
      else
        rows
      end
    else
      rows
    end
  end

  defp memory_channels(hub_id) do
    filtered =
      State.get(:memory_channels)
      |> List.wrap()
      |> Enum.filter(fn c ->
        hub_id in [nil, ""] or c["hubId"] == hub_id or c["colonyId"] == hub_id
      end)

    if hub_id not in [nil, "", "anticeil"] do
      types = Enum.map(filtered, &(&1["type"] || "text"))

      {filtered, _} =
        if filtered == [] do
          general = %{
            "id" => "ch-#{base36_now()}-general",
            "name" => "general",
            "description" => "Saluran obrolan umum",
            "category" => "CHANNELS",
            "hubId" => hub_id,
            "colonyId" => hub_id,
            "type" => "text",
            "isPrivate" => false,
            "isDirectMessage" => false
          }

          State.update(:memory_channels, &(&1 ++ [general]))
          {filtered ++ [general], types}
        else
          {filtered, types}
        end

      filtered =
        if "voice" not in types do
          voice = %{
            "id" => "ch-#{base36_now()}-voice-#{random_suffix()}",
            "name" => "General Voice",
            "description" => "Saluran suara dan video",
            "category" => "CHANNELS",
            "hubId" => hub_id,
            "colonyId" => hub_id,
            "type" => "voice",
            "isPrivate" => false,
            "isDirectMessage" => false
          }

          State.update(:memory_channels, &(&1 ++ [voice]))
          filtered ++ [voice]
        else
          filtered
        end

      if "forum" not in types do
        forum = %{
          "id" => "ch-#{base36_now()}-forum-#{random_suffix()}",
          "name" => "forum-diskusi",
          "description" => "Ruang diskusi terorganisir",
          "category" => "CHANNELS",
          "hubId" => hub_id,
          "colonyId" => hub_id,
          "type" => "forum",
          "isPrivate" => false,
          "isDirectMessage" => false
        }

        State.update(:memory_channels, &(&1 ++ [forum]))
        filtered ++ [forum]
      else
        filtered
      end
    else
      filtered
    end
  end

  def clamp_channel_user_limit(type, user_limit) when is_number(user_limit) do
    normalized = max(0, trunc(user_limit))

    cond do
      normalized == 0 -> 0
      type == "voice" -> min(normalized, @max_voice_users_mesh)
      type == "stage" -> min(normalized, @max_stage_listeners_mesh)
      true -> normalized
    end
  end

  def clamp_channel_user_limit(_type, _user_limit), do: nil

  def create_channel(caller_id, body) do
    Bootstrap.ensure_tables()
    name = body["name"]
    description = body["description"] || ""
    category = body["category"] || "CHANNELS"
    type = body["type"] || "text"
    is_private = body["isPrivate"] == true
    target_hub_id = body["hubId"] || body["colonyId"] || "anticeil"

    case Permissions.assert_colony_moderation_permission(
           target_hub_id,
           caller_id,
           "manage_colony"
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        if name in [nil, ""] do
          {:error, 400, %{message: "Channel name is required"}}
        else
          do_create_channel(
            caller_id,
            body,
            name,
            description,
            category,
            type,
            is_private,
            target_hub_id
          )
        end
    end
  end

  defp do_create_channel(
         _caller_id,
         body,
         name,
         description,
         category,
         type,
         is_private,
         target_hub_id
       ) do
    memory_count =
      State.get(:memory_channels)
      |> List.wrap()
      |> Enum.count(
        &((&1["hubId"] == target_hub_id or &1["colonyId"] == target_hub_id) and
            not &1["isDirectMessage"] and not &1["isGroupDm"])
      )

    db_count =
      case Db.query(
             "SELECT COUNT(*)::int AS cnt FROM anticeil_community_channels WHERE hub_id = $1 AND (is_direct_message = false OR is_direct_message IS NULL)",
             [target_hub_id]
           ) do
        {:ok, [row | _]} -> to_int(row["cnt"])
        _ -> 0
      end

    existing_count = max(memory_count, db_count)

    if existing_count >= @max_colony_channels do
      {:error, 400,
       %{
         error: "COLONY_CHANNEL_LIMIT_REACHED",
         message: "Maksimal #{@max_colony_channels} channel per Colony telah tercapai."
       }}
    else
      clamped_user_limit = clamp_channel_user_limit(type, body["userLimit"])
      platform_id = State.resolve_platform_id(nil, body, %{}, %{})

      clean_name =
        if type == "voice" do
          String.trim(name)
        else
          name
          |> String.downcase()
          |> String.replace(~r/[^a-z0-9\-_]/, "-")
          |> String.replace(~r/-+/, "-")
          |> String.replace(~r/^-|-$/, "")
          |> then(&if(&1 == "", do: "channel-#{System.system_time(:millisecond)}", else: &1))
        end

      id =
        "ch-#{base36_now()}-#{type}-#{clean_name |> String.downcase() |> String.replace(~r/[^a-z0-9]/, "") |> String.slice(0, 20)}"

      overwrites =
        case body["permissionOverwrites"] do
          list when is_list(list) -> list
          %{} = map -> map
          _ -> []
        end

      new_channel =
        %{
          "id" => id,
          "name" => clean_name,
          "description" => description,
          "category" => category,
          "hubId" => target_hub_id,
          "colonyId" => target_hub_id,
          "categoryId" => body["categoryId"],
          "categoryName" => body["categoryName"],
          "type" => type,
          "isPrivate" => is_private,
          "isDirectMessage" => false,
          "slowmode" => if(is_number(body["slowmode"]), do: body["slowmode"], else: 0),
          "contentVisibility" => body["contentVisibility"] || "default",
          "isAnnouncement" => body["isAnnouncement"] == true or type == "announcement",
          "defaultAutoArchiveDuration" =>
            if(is_number(body["defaultAutoArchiveDuration"]),
              do: body["defaultAutoArchiveDuration"],
              else: 1440
            ),
          "permissionOverwrites" => overwrites
        }
        |> then(fn map ->
          if clamped_user_limit != nil,
            do: Map.put(map, "userLimit", clamped_user_limit),
            else: map
        end)
        |> then(fn map ->
          if is_number(body["bitrate"]), do: Map.put(map, "bitrate", body["bitrate"]), else: map
        end)

      insert_channel_row(new_channel, platform_id, clamped_user_limit, body)

      State.update(:memory_channels, &(&1 ++ [new_channel]))
      Kv.set("colony_channels_kv", State.get(:memory_channels))

      if target_hub_id not in [nil, "", "anticeil"] do
        Audit.record_colony_audit_log(%{
          hubId: target_hub_id,
          action: "CHANNEL_CREATED",
          targetName: "##{clean_name}",
          targetId: id,
          details: %{
            "type" => type,
            "isPrivate" => is_private,
            "categoryName" => body["categoryName"] || category
          }
        })
      end

      Realtime.emit_global("COMMUNITY_CHANNEL_CREATED", new_channel)
      {:ok, new_channel}
    end
  end

  defp insert_channel_row(channel, platform_id, clamped_user_limit, body) do
    Db.query(
      """
      INSERT INTO anticeil_community_channels
        (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private,
         category_id, category_name, slowmode, content_visibility, is_announcement,
         default_auto_archive_duration, user_limit, bitrate, permission_overwrites)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
      ON CONFLICT (id) DO UPDATE SET
        name = $2, description = $3, type = $8, is_private = $9, category_id = $10,
        category_name = $11, slowmode = $12, content_visibility = $13, is_announcement = $14,
        default_auto_archive_duration = $15, user_limit = $16, bitrate = $17, permission_overwrites = $18
      """,
      [
        channel["id"],
        channel["name"],
        channel["description"],
        channel["category"],
        channel["hubId"],
        false,
        platform_id,
        channel["type"],
        channel["isPrivate"],
        channel["categoryId"],
        channel["categoryName"],
        channel["slowmode"],
        channel["contentVisibility"],
        channel["isAnnouncement"],
        channel["defaultAutoArchiveDuration"],
        clamped_user_limit || 0,
        if(is_number(body["bitrate"]), do: body["bitrate"], else: 64_000),
        Jason.encode!(channel["permissionOverwrites"] || [])
      ]
    )
  end

  defp resolve_type(r) do
    raw_type = r["type"]

    if raw_type not in [nil, "text"] do
      raw_type
    else
      lower = String.downcase("#{r["name"] || ""} #{r["id"] || ""}")

      cond do
        String.contains?(lower, "voice") -> "voice"
        String.contains?(lower, "forum") or String.contains?(lower, "diskusi") -> "forum"
        String.contains?(lower, "kanban") -> "kanban"
        true -> raw_type || "text"
      end
    end
  end

  defp base36_now, do: System.system_time(:millisecond) |> Integer.to_string(36)

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end

  def resolve_channel_meta(channel_id) do
    case Db.query("SELECT * FROM anticeil_community_channels WHERE id = $1 LIMIT 1", [channel_id]) do
      {:ok, [row | _]} ->
        %{
          hubId: row["hub_id"],
          hubName: hub_name(row["hub_id"]),
          name: row["name"],
          channelName: row["name"],
          row: row
        }

      _ ->
        case Enum.find(
               State.get(:memory_channels) || [],
               &(is_map(&1) and &1["id"] == channel_id)
             ) do
          nil ->
            nil

          channel ->
            hub_id = channel["hubId"] || channel["colonyId"]

            %{
              hubId: hub_id,
              hubName: memory_hub_name(hub_id),
              name: channel["name"],
              channelName: channel["name"],
              row: channel
            }
        end
    end
  end

  defp hub_name(nil), do: nil

  defp hub_name(hub_id) do
    case Db.query("SELECT name FROM anticeil_community_hubs WHERE id = $1 LIMIT 1", [hub_id]) do
      {:ok, [%{"name" => name} | _]} -> name
      _ -> memory_hub_name(hub_id)
    end
  end

  defp memory_hub_name(hub_id) do
    State.get(:memory_hubs)
    |> List.wrap()
    |> Enum.find(&(is_map(&1) and &1["id"] == hub_id))
    |> then(&(&1 && &1["name"]))
  end

  def update_channel(caller_id, channel_id, body) do
    Bootstrap.ensure_tables()
    meta = resolve_channel_meta(channel_id)

    with :ok <- authorize_channel_management(caller_id, meta) do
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
          clamp_channel_user_limit(type || "voice", to_number(user_limit)) || 0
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
          {:ok, [row | _]} -> format_channel_row(row)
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
          format_channel_row(%{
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

      Kv.set("colony_channels_kv", State.get(:memory_channels))
      Realtime.emit_global("COMMUNITY_CHANNEL_UPDATED", updated_channel)
      {:ok, updated_channel}
    end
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
      updated_channel || format_channel_row(next)
    end
  end

  def get_channel_permissions(caller_id, channel_id) do
    Bootstrap.ensure_tables()

    case Messages.verify_channel_access(caller_id, channel_id) do
      %{ok: false} = access ->
        {:error, access[:status] || 403, %{error: access[:error], message: access[:message]}}

      _ ->
        db_permissions =
          case Db.query(
                 "SELECT permission_overwrites FROM anticeil_community_channels WHERE id = $1",
                 [
                   channel_id
                 ]
               ) do
            {:ok, [%{"permission_overwrites" => raw} | _]} when not is_nil(raw) ->
              parsed =
                if is_binary(raw) do
                  case Jason.decode(raw) do
                    {:ok, decoded} -> decoded
                    _ -> nil
                  end
                else
                  raw
                end

              if is_list(parsed), do: parsed, else: nil

            _ ->
              nil
          end

        case db_permissions do
          nil ->
            memory = State.get(:memory_channels) || []

            case Enum.find(memory, &(is_map(&1) and &1["id"] == channel_id)) do
              nil -> {:ok, []}
              channel -> {:ok, channel["permissionOverwrites"] || []}
            end

          list ->
            {:ok, list}
        end
    end
  end

  def update_channel_permission(caller_id, channel_id, target_id, body) do
    Bootstrap.ensure_tables()
    meta = resolve_channel_meta(channel_id)
    type = body["type"] || "role"
    name = body["name"] || target_id
    allow = if is_list(body["allow"]), do: body["allow"], else: []
    deny = if is_list(body["deny"]), do: body["deny"], else: []

    with :ok <- authorize_channel_management(caller_id, meta) do
      overwrite_item = %{
        "id" => target_id,
        "type" => type,
        "name" => name,
        "allow" => allow,
        "deny" => deny
      }

      {hub_id, channel_name} =
        case Db.query(
               "SELECT hub_id, name, permission_overwrites FROM anticeil_community_channels WHERE id = $1",
               [
                 channel_id
               ]
             ) do
          {:ok, [row | _]} ->
            current_overwrites =
              case row["permission_overwrites"] do
                raw when is_binary(raw) ->
                  case Jason.decode(raw) do
                    {:ok, decoded} when is_list(decoded) -> decoded
                    _ -> []
                  end

                raw when is_list(raw) ->
                  raw

                _ ->
                  []
              end

            next_overwrites =
              current_overwrites
              |> Enum.reject(&(is_map(&1) and &1["id"] == target_id))
              |> Kernel.++([overwrite_item])

            Db.query(
              "UPDATE anticeil_community_channels SET permission_overwrites = $1, updated_at = NOW() WHERE id = $2",
              [Jason.encode!(next_overwrites), channel_id]
            )

            {row["hub_id"] || "anticeil", row["name"] || channel_id}

          _ ->
            {"anticeil", channel_id}
        end

      {hub_id, channel_name} =
        case Enum.find(
               State.get(:memory_channels) || [],
               &(is_map(&1) and &1["id"] == channel_id)
             ) do
          nil ->
            {hub_id, channel_name}

          channel ->
            current =
              if is_list(channel["permissionOverwrites"]),
                do: channel["permissionOverwrites"],
                else: []

            next =
              current
              |> Enum.reject(&(is_map(&1) and &1["id"] == target_id))
              |> Kernel.++([overwrite_item])

            State.update(:memory_channels, fn list ->
              Enum.map(
                list,
                &if(is_map(&1) and &1["id"] == channel_id,
                  do: Map.put(&1, "permissionOverwrites", next),
                  else: &1
                )
              )
            end)

            {channel["hubId"] || hub_id, channel["name"] || channel_name}
        end

      Audit.record_colony_audit_log(%{
        hubId: hub_id,
        action: "CHANNEL_PERMISSION_UPDATE",
        targetName: "##{channel_name}",
        targetId: target_id,
        details: %{
          "targetId" => target_id,
          "type" => type,
          "allowCount" => length(allow),
          "denyCount" => length(deny)
        }
      })

      Realtime.emit_global("COMMUNITY_CHANNEL_PERMISSIONS_UPDATED", %{
        channelId: channel_id,
        overwrite: overwrite_item
      })

      {:ok, overwrite_item}
    end
  end

  def delete_channel_permission(caller_id, channel_id, target_id) do
    Bootstrap.ensure_tables()
    meta = resolve_channel_meta(channel_id)

    with :ok <- authorize_channel_management(caller_id, meta) do
      {hub_id, channel_name} =
        case Db.query(
               "SELECT hub_id, name, permission_overwrites FROM anticeil_community_channels WHERE id = $1",
               [
                 channel_id
               ]
             ) do
          {:ok, [row | _]} ->
            current =
              case row["permission_overwrites"] do
                raw when is_binary(raw) ->
                  case Jason.decode(raw) do
                    {:ok, decoded} when is_list(decoded) -> decoded
                    _ -> []
                  end

                raw when is_list(raw) ->
                  raw

                _ ->
                  []
              end

            next = Enum.reject(current, &(is_map(&1) and &1["id"] == target_id))

            Db.query(
              "UPDATE anticeil_community_channels SET permission_overwrites = $1, updated_at = NOW() WHERE id = $2",
              [Jason.encode!(next), channel_id]
            )

            {row["hub_id"] || "anticeil", row["name"] || channel_id}

          _ ->
            {"anticeil", channel_id}
        end

      {hub_id, channel_name} =
        case Enum.find(
               State.get(:memory_channels) || [],
               &(is_map(&1) and &1["id"] == channel_id)
             ) do
          nil ->
            {hub_id, channel_name}

          channel ->
            current =
              if is_list(channel["permissionOverwrites"]),
                do: channel["permissionOverwrites"],
                else: []

            next = Enum.reject(current, &(is_map(&1) and &1["id"] == target_id))

            State.update(:memory_channels, fn list ->
              Enum.map(list, fn item ->
                if is_map(item) and item["id"] == channel_id,
                  do: Map.put(item, "permissionOverwrites", next),
                  else: item
              end)
            end)

            {channel["hubId"] || hub_id, channel["name"] || channel_name}
        end

      Audit.record_colony_audit_log(%{
        hubId: hub_id,
        action: "CHANNEL_PERMISSION_DELETE",
        targetName: "##{channel_name}",
        targetId: target_id,
        details: %{"targetId" => target_id}
      })

      Realtime.emit_global("COMMUNITY_CHANNEL_PERMISSIONS_UPDATED", %{
        channelId: channel_id,
        deletedTargetId: target_id
      })

      {:ok, %{success: true, channelId: channel_id, targetId: target_id}}
    end
  end

  def delete_channel(caller_id, channel_id) do
    Bootstrap.ensure_tables()
    meta = resolve_channel_meta(channel_id)

    with :ok <- authorize_channel_management(caller_id, meta) do
      platform_id = State.resolve_platform_id(nil, %{}, %{}, %{})

      Db.query("DELETE FROM anticeil_community_messages WHERE channel_id = $1", [channel_id])
      Db.query("DELETE FROM anticeil_assignments WHERE channel_id = $1", [channel_id])
      Db.query("DELETE FROM anticeil_calendar_events WHERE channel_id = $1", [channel_id])

      Db.query(
        "DELETE FROM anticeil_community_channels WHERE id = $1 AND (platform_id = $2 OR platform_id IS NULL)",
        [channel_id, platform_id]
      )

      State.update(:memory_channels, fn list ->
        Enum.reject(list || [], &(is_map(&1) and &1["id"] == channel_id))
      end)

      State.update(:memory_messages, fn map ->
        map = if is_map(map), do: map, else: %{}
        Map.delete(map, channel_id)
      end)

      Kv.set("colony_channels_kv", State.get(:memory_channels))
      Kv.set("colony_messages_kv", State.get(:memory_messages))

      hub_id = meta && meta.hubId

      if hub_id not in [nil, "", "anticeil"] do
        Audit.record_colony_audit_log(%{
          hubId: hub_id,
          action: "CHANNEL_DELETED",
          targetName: "##{(meta && meta.name) || channel_id}",
          targetId: channel_id
        })
      end

      Realtime.emit_global("COMMUNITY_CHANNEL_DELETED", %{"id" => channel_id})
      {:ok, %{success: true, id: channel_id}}
    end
  end

  defp authorize_channel_management(caller_id, %{hubId: hub_id}) when hub_id not in [nil, ""] do
    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:ok, _} -> :ok
      {:error, error} -> {:error, error.status, %{error: error.error, message: error.message}}
    end
  end

  defp authorize_channel_management(caller_id, _meta) do
    if caller_id in [nil, "", "default-user"] do
      {:error, 401, %{error: "UNAUTHORIZED", message: "Autentikasi diperlukan."}}
    else
      :ok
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

  def format_channel_row(r, resolved_type_override \\ nil) when is_map(r) do
    name = get(r, :name, "") || ""
    id = get(r, :id, "") || ""

    raw_type = get(r, :type, nil)

    resolved_type =
      resolved_type_override ||
        if raw_type not in [nil, "text"] do
          raw_type
        else
          lower = String.downcase("#{name} #{id}")

          cond do
            String.contains?(lower, "voice") -> "voice"
            String.contains?(lower, "forum") or String.contains?(lower, "diskusi") -> "forum"
            String.contains?(lower, "kanban") -> "kanban"
            true -> raw_type || "text"
          end
        end

    overwrites =
      case get(r, :permission_overwrites, get(r, :permissionOverwrites, nil)) do
        raw when is_binary(raw) ->
          case Jason.decode(raw) do
            {:ok, parsed} -> parsed
            _ -> []
          end

        raw when is_list(raw) ->
          raw

        _ ->
          []
      end

    avatar_val = get(r, :avatar_url, get(r, :avatar, get(r, :iconUrl, nil)))

    user_limit = get(r, :user_limit, get(r, :userLimit, nil))
    bitrate = get(r, :bitrate, nil)

    channel =
      %{
        "id" => id,
        "name" => name,
        "description" => get(r, :description, "") || "",
        "category" => get(r, :category, "CHANNELS") || "CHANNELS",
        "hubId" => get(r, :hub_id, get(r, :hubId, "anticeil")),
        "colonyId" => get(r, :hub_id, get(r, :colonyId, "anticeil")),
        "categoryId" => get(r, :category_id, get(r, :categoryId, nil)),
        "categoryName" => get(r, :category_name, get(r, :categoryName, nil)),
        "type" => resolved_type,
        "isPrivate" => to_bool(get(r, :is_private, get(r, :isPrivate, false))),
        "isDirectMessage" => to_bool(get(r, :is_direct_message, get(r, :isDirectMessage, false))),
        "dmUserId" => get(r, :dm_user_id, get(r, :dmUserId, nil)),
        "slowmode" => to_int(get(r, :slowmode, 0)),
        "contentVisibility" =>
          get(r, :content_visibility, get(r, :contentVisibility, "default")) || "default",
        "isAnnouncement" =>
          to_bool(get(r, :is_announcement, get(r, :isAnnouncement, false))) or
            resolved_type == "announcement",
        "defaultAutoArchiveDuration" =>
          to_int(
            get(r, :default_auto_archive_duration, get(r, :defaultAutoArchiveDuration, 1440)),
            1440
          ),
        "permissionOverwrites" => if(is_list(overwrites), do: overwrites, else: [])
      }
      |> then(fn map ->
        if avatar_val,
          do: map |> Map.put("avatar", avatar_val) |> Map.put("iconUrl", avatar_val),
          else: map
      end)
      |> then(fn map ->
        if user_limit != nil, do: Map.put(map, "userLimit", to_int(user_limit)), else: map
      end)
      |> then(fn map ->
        if bitrate != nil, do: Map.put(map, "bitrate", to_int(bitrate)), else: map
      end)

    channel
  end

  defp get(map, key, default) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> default
    end
  end

  defp to_bool(value), do: value in [true, 1, "1", "true", "t"]

  defp to_int(value, default \\ 0)

  defp to_int(nil, default), do: default
  defp to_int(value, _default) when is_integer(value), do: value
  defp to_int(value, _default) when is_float(value), do: trunc(value)

  defp to_int(value, default) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> default
    end
  end

  defp to_int(_, default), do: default
end
