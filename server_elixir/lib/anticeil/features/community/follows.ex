defmodule AnticeilChatApi.Features.Community.Follows do
  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Community.{Audit, Runtime}

  def list_announcement_channels do
    by_id =
      case Db.query("""
           SELECT c.id, c.name, c.description, c.hub_id, c.type, c.is_announcement,
                  h.name AS colony_name, h.icon_url AS colony_icon
           FROM anticeil_community_channels c
           JOIN anticeil_community_hubs h ON h.id = c.hub_id
           WHERE (c.is_announcement = true OR c.type = 'announcement' OR COALESCE(h.is_public, true) = true)
             AND (c.is_direct_message = false OR c.is_direct_message IS NULL)
             AND (c.is_private = false OR c.is_private IS NULL)
           ORDER BY c.created_at DESC
           LIMIT 100
           """) do
        {:ok, rows} ->
          Map.new(rows, fn r ->
            {r["id"],
             %{
               id: r["id"],
               name: r["name"],
               description: r["description"] || "",
               colonyId: r["hub_id"],
               colonyName: r["colony_name"] || "Colony",
               colonyIcon: r["colony_icon"] || nil,
               type: r["type"] || "text",
               isAnnouncement: r["is_announcement"] == true or r["type"] == "announcement"
             }}
          end)

        _ ->
          %{}
      end

    Map.values(by_id)
  end

  def list_followed_channels(colony_id, channel_id_filter \\ nil) do
    list = Kv.get("colony_followed_channels_#{colony_id}", [])
    safe = if is_list(list), do: list, else: []

    if channel_id_filter in [nil, ""] do
      safe
    else
      Enum.filter(
        safe,
        &(&1["targetChannelId"] == channel_id_filter or &1["sourceChannelId"] == channel_id_filter)
      )
    end
  end

  def is_public_followable_source_channel?(source_channel_id) do
    clean_id = source_channel_id |> to_string() |> String.trim()

    cond do
      clean_id == "" ->
        false

      Enum.any?(["dm-", "dm_", "gdm-", "gdm_"], &String.starts_with?(clean_id, &1)) ->
        false

      true ->
        case Db.query(
               """
               SELECT c.is_private, c.is_direct_message, c.is_announcement, c.type, h.is_public
               FROM anticeil_community_channels c
               LEFT JOIN anticeil_community_hubs h ON h.id = c.hub_id
               WHERE c.id = $1 LIMIT 1
               """,
               [clean_id]
             ) do
          {:ok, [r | _]} ->
            if r["is_private"] == true or r["is_direct_message"] == true do
              false
            else
              is_ann = r["is_announcement"] == true or r["type"] == "announcement"
              is_ann and r["is_public"] != false
            end

          _ ->
            false
        end
    end
  end

  def follow_announcement_channel(params) do
    source_channel_id = params.sourceChannelId
    target_colony_id = params.targetColonyId
    target_channel_id = params.targetChannelId
    body = params[:body] || %{}

    if not is_public_followable_source_channel?(source_channel_id) do
      raise "Hanya saluran pengumuman publik yang dapat diikuti."
    end

    source_channel_name = body["sourceChannelName"] || "announcement"
    source_colony_id = body["sourceColonyId"] || ""
    source_colony_name = body["sourceColonyName"] || "Colony"
    target_channel_name = body["targetChannelName"] || ""

    {source_channel_name, source_colony_id, source_colony_name} =
      case Db.query(
             """
             SELECT c.id, c.name, c.hub_id, h.name AS hub_name
             FROM anticeil_community_channels c
             LEFT JOIN anticeil_community_hubs h ON h.id = c.hub_id
             WHERE c.id = $1 LIMIT 1
             """,
             [source_channel_id]
           ) do
        {:ok, [row | _]} ->
          {
            row["name"] || source_channel_name,
            row["hub_id"] || source_colony_id,
            row["hub_name"] || source_colony_name
          }

        _ ->
          {source_channel_name, source_colony_id, source_colony_name}
      end

    target_channel_name =
      if target_channel_name == "" do
        case Db.query("SELECT name FROM anticeil_community_channels WHERE id = $1 LIMIT 1", [
               target_channel_id
             ]) do
          {:ok, [row | _]} -> row["name"] || ""
          _ -> ""
        end
      else
        target_channel_name
      end

    target_channel_name =
      if target_channel_name == "",
        do: Runtime.get_channel_name(target_channel_id, target_channel_id),
        else: target_channel_name

    key = "colony_followed_channels_#{target_colony_id}"
    existing = Kv.get(key, [])
    safe = if is_list(existing), do: existing, else: []

    dup =
      Enum.find(safe, fn f ->
        is_map(f) and f["sourceChannelId"] == source_channel_id and
          f["targetChannelId"] == target_channel_id
      end)

    if dup do
      dup
    else
      record = %{
        "id" => "follow_#{System.system_time(:millisecond)}_#{random_hex(2)}",
        "colonyId" => target_colony_id,
        "targetChannelId" => target_channel_id,
        "targetChannelName" => target_channel_name || target_channel_id,
        "sourceChannelId" => source_channel_id,
        "sourceChannelName" => source_channel_name,
        "sourceColonyId" => source_colony_id,
        "sourceColonyName" => source_colony_name,
        "enabled" => true,
        "deliveryCount" => 0,
        "lastDeliveredAt" => nil,
        "createdBy" => params[:userId] || "me",
        "createdAt" => Time.now_iso()
      }

      Kv.set(key, [record | safe])

      Audit.record_colony_audit_log(%{
        hubId: target_colony_id,
        action: "CHANNEL_FOLLOW_ADDED",
        actorName: params[:actorName] || "Admin",
        targetName: "##{source_channel_name}",
        details: %{
          "followId" => record["id"],
          "sourceChannelId" => source_channel_id,
          "targetChannelId" => target_channel_id
        }
      })

      record
    end
  end

  def update_followed_channel(params) do
    key = "colony_followed_channels_#{params.colonyId}"
    list = Kv.get(key, [])
    safe = if is_list(list), do: list, else: []
    updates = params.updates

    resolved_target_name =
      cond do
        updates[:targetChannelName] != nil ->
          to_string(updates[:targetChannelName])

        updates[:targetChannelId] != nil ->
          Runtime.get_channel_name(updates[:targetChannelId], updates[:targetChannelId])

        true ->
          nil
      end

    {next, updated_item} =
      Enum.map_reduce(safe, nil, fn f, _updated ->
        if is_map(f) and f["id"] == params.followId do
          item =
            f
            |> then(fn m ->
              if updates[:targetChannelId],
                do: Map.put(m, "targetChannelId", to_string(updates[:targetChannelId])),
                else: m
            end)
            |> then(fn m ->
              if resolved_target_name != nil,
                do: Map.put(m, "targetChannelName", resolved_target_name),
                else: m
            end)
            |> then(fn m ->
              if is_boolean(updates[:enabled]),
                do: Map.put(m, "enabled", updates[:enabled]),
                else: m
            end)
            |> Map.put("updatedAt", Time.now_iso())

          {item, item}
        else
          {f, nil}
        end
      end)

    Kv.set(key, next)
    updated_item || %{success: true, id: params.followId}
  end

  def unfollow_channel(params) do
    key = "colony_followed_channels_#{params.colonyId}"
    list = Kv.get(key, [])

    next =
      if is_list(list),
        do: Enum.reject(list, &(is_map(&1) and &1["id"] == params.followId)),
        else: []

    Kv.set(key, next)
    %{success: true, id: params.followId}
  end

  defp random_hex(bytes), do: :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)
end
