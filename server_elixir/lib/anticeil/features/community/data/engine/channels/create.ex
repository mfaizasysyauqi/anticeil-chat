defmodule Anticeil.Features.Community.Engine.Channels.Create do
  @max_colony_channels 500
  @max_colony_roles 250
  @max_voice_users_mesh 25
  @max_stage_listeners_mesh 100

  def max_colony_channels, do: @max_colony_channels
  def max_colony_roles, do: @max_colony_roles

  alias Anticeil.Core.{Db, Kv}
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Features.Community.Engine.{Bootstrap, DmMembers}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Engine.Channels.{Format, Ids}
  alias Anticeil.Features.Community.Moderation.Permissions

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

    if dm_payload?(body) do
      create_dm_channel(caller_id, body)
    else
      create_colony_channel(caller_id, body)
    end
  end

  defp create_colony_channel(caller_id, body) do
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

  defp dm_payload?(body) do
    channel_id = to_string(body["id"] || "")

    body["isDirectMessage"] == true or body["isGroupDm"] == true or
      body["category"] == "DIRECT MESSAGES" or
      String.starts_with?(channel_id, "dm-") or String.starts_with?(channel_id, "gdm-")
  end

  defp create_dm_channel(caller_id, body) do
    caller_id = to_string(caller_id || "")

    if caller_id in ["", "default-user", "me"] do
      {:error, 401, %{error: "UNAUTHORIZED", message: "Autentikasi diperlukan."}}
    else
      requested_id = to_string(body["id"] || "")
      is_group = body["isGroupDm"] == true or String.starts_with?(requested_id, "gdm-")

      channel_id =
        if requested_id != "",
          do: requested_id,
          else: "dm-#{System.system_time(:millisecond)}-#{random_suffix()}"

      member_ids =
        DmMembers.parse(
          List.wrap(body["dmUserIds"]) ++
            [caller_id] ++ List.wrap(if is_group, do: [], else: [body["dmUserId"]])
        )

      name = body["name"] || "Direct Message"
      description = body["description"] || ""
      peer_id = Enum.find(member_ids, &(&1 != caller_id))

      case Db.query(
             """
             INSERT INTO anticeil_community_channels
               (id, name, description, category, hub_id, is_direct_message, dm_user_id, dm_user_ids)
             VALUES ($1, $2, $3, 'DIRECT MESSAGES', 'anticeil', TRUE, $4, $5)
             ON CONFLICT (id) DO UPDATE SET
               name = COALESCE(NULLIF($2, ''), anticeil_community_channels.name),
               description = COALESCE(NULLIF($3, ''), anticeil_community_channels.description),
               dm_user_ids = $5
             RETURNING *
             """,
             [channel_id, name, description, peer_id, Jason.encode!(member_ids)]
           ) do
        {:ok, [row | _]} ->
          channel = Format.format_channel_row(row)

          State.update(:memory_channels, fn channels ->
            channels = List.wrap(channels)

            if Enum.any?(channels, &(is_map(&1) and &1["id"] == channel_id)) do
              Enum.map(channels, fn existing ->
                if is_map(existing) and existing["id"] == channel_id,
                  do: Map.merge(existing, channel),
                  else: existing
              end)
            else
              channels ++ [channel]
            end
          end)

          Kv.set("colony_channels_kv", State.get(:memory_channels))
          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_CHANNEL_CREATED", channel)
          {:ok, channel}

        _ ->
          {:error, 500, %{message: "Gagal membuat percakapan."}}
      end
    end
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 4)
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
        &(is_map(&1) and (&1["hubId"] == target_hub_id or &1["colonyId"] == target_hub_id) and
            &1["isDirectMessage"] != true and &1["isGroupDm"] != true)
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
        "ch-#{Ids.base36_now()}-#{type}-#{clean_name |> String.downcase() |> String.replace(~r/[^a-z0-9]/, "") |> String.slice(0, 20)}"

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
          "isGroupDm" => false,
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

      case insert_channel_row(new_channel, platform_id, clamped_user_limit, body) do
        {:error, reason} ->
          require Logger
          Logger.error("Failed to insert channel row #{id} (#{type}): #{inspect(reason)}")

          {:error, 500,
           %{error: "DB_ERROR", message: "Gagal menyimpan channel ke database."}}

        _ ->
          State.update(:memory_channels, &(List.wrap(&1) ++ [new_channel]))
          Kv.set("colony_channels_kv", State.get(:memory_channels))

          if target_hub_id not in [nil, "", "anticeil"] do
            try do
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
            rescue
              e ->
                require Logger
                Logger.warning("Failed to record CHANNEL_CREATED audit log: #{inspect(e)}")
            end
          end

          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_CHANNEL_CREATED", new_channel)
          {:ok, new_channel}
      end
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

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_int(_), do: 0
end
