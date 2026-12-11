defmodule AnticeilChatApi.Features.Community.Engine.Channels do
  alias AnticeilChatApi.Core.{Db, Kv}
  alias AnticeilChatApi.Features.Community.Audit
  alias AnticeilChatApi.Features.Community.Engine.{Bootstrap, State}
  alias AnticeilChatApi.Features.Community.Moderation.Permissions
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
