defmodule Anticeil.Features.Community.Engine.Unread do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Engine.{Bootstrap, DmMembers, Friends, Users}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Users.Permissions.FriendsKv

  @official_hub_id "anticeil"
  @friend_activity_types ["friend_online", "friend_profile_update", "friend_anniversary"]

  def get_unread_counts(user_id) do
    Bootstrap.ensure_tables()

    if user_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED", message: "Autentikasi diperlukan."}}
    else
      counts = %{anticeil: 0, servers: %{}, friends: %{}, channels: %{}, total: 0}
      equivalent_ids = Users.resolve_equivalent_user_ids(user_id)

      case Db.query(unread_messages_sql(), [user_id, equivalent_ids]) do
        {:ok, rows} ->
          context = %{
            user_id: user_id,
            equivalent_ids: equivalent_ids,
            friend_ids: MapSet.new(Friends.resolve_accepted_friend_ids(user_id)),
            member_hub_ids: member_hub_ids(equivalent_ids)
          }

          {counts, total_dm_unread} = accumulate_db_rows(rows, context, counts)
          unread_notifs = count_relevant_notifications(context)
          counts = %{counts | anticeil: total_dm_unread + unread_notifs}

          {:ok, %{success: true, counts: counts, unreadCounts: flat_map(counts)}}

        _ ->
          memory_counts = accumulate_memory_counts(user_id, counts)
          {:ok, %{success: true, counts: memory_counts, unreadCounts: flat_map(memory_counts)}}
      end
    end
  end

  defp unread_messages_sql do
    """
    SELECT
        m.channel_id,
        c.hub_id,
        c.category,
        c.is_direct_message,
        c.dm_user_id,
        c.dm_user_ids,
        COUNT(m.id)::int AS unread_count
    FROM anticeil_community_messages m
    INNER JOIN anticeil_community_channels c
        ON c.id = m.channel_id
    LEFT JOIN anticeil_community_channel_reads r
        ON r.channel_id = m.channel_id AND r.user_id = $1
    WHERE m.sender_id != $1
      AND (r.last_read_at IS NULL OR m.created_at > r.last_read_at)
      AND (
        COALESCE(c.hub_id, 'anticeil') = 'anticeil'
        OR EXISTS (
          SELECT 1 FROM anticeil_community_members mem
          WHERE mem.hub_id = c.hub_id AND mem.user_id = ANY($2::varchar[])
        )
      )
    GROUP BY m.channel_id, c.hub_id, c.category, c.is_direct_message, c.dm_user_id, c.dm_user_ids
    """
  end

  defp member_hub_ids(equivalent_ids) do
    case Db.query(
           "SELECT DISTINCT hub_id FROM anticeil_community_members WHERE user_id = ANY($1::varchar[])",
           [equivalent_ids]
         ) do
      {:ok, rows} ->
        rows
        |> Enum.map(& &1["hub_id"])
        |> Enum.reject(&is_nil/1)
        |> MapSet.new()

      _ ->
        MapSet.new()
    end
  end

  defp accumulate_db_rows(rows, context, counts) do
    Enum.reduce(rows, {counts, 0}, fn row, {acc, total_dm} ->
      count = to_int(row["unread_count"])

      cond do
        count <= 0 ->
          {acc, total_dm}

        dm_row?(row) ->
          accumulate_db_dm_row(row, count, context, acc, total_dm)

        true ->
          accumulate_db_hub_row(row, count, acc, total_dm)
      end
    end)
  end

  defp accumulate_db_dm_row(row, count, context, acc, total_dm) do
    channel_id = row["channel_id"]

    if dm_member_visible?(row["dm_user_ids"], context.user_id) do
      case dm_peer_id(channel_id, row["dm_user_id"], context.user_id) do
        nil ->
          {add_channel_unread(acc, channel_id, count), total_dm + count}

        peer_id ->
          if dm_peer_visible?(channel_id, peer_id, context.friend_ids) do
            acc =
              acc
              |> add_channel_unread(channel_id, count)
              |> add_friend_unread(peer_id, count)

            {acc, total_dm + count}
          else
            {acc, total_dm}
          end
      end
    else
      {acc, total_dm}
    end
  end

  defp accumulate_db_hub_row(row, count, acc, total_dm) do
    hub_id = row["hub_id"] || @official_hub_id
    acc = add_channel_unread(acc, row["channel_id"], count)

    if hub_id == @official_hub_id do
      {acc, total_dm}
    else
      {%{acc | servers: Map.update(acc.servers, hub_id, count, &(&1 + count))}, total_dm}
    end
  end

  defp count_relevant_notifications(context) do
    case Db.query(
           """
           SELECT id, channel_id, hub_id, actor_id, type
           FROM anticeil_notifications
           WHERE user_id = ANY($1::varchar[]) AND is_read = FALSE
           """,
           [context.equivalent_ids]
         ) do
      {:ok, rows} ->
        channels = load_notification_channels(rows)
        Enum.count(rows, &notification_relevant?(&1, context, channels))

      _ ->
        0
    end
  end

  defp load_notification_channels(rows) do
    channel_ids =
      rows
      |> Enum.map(& &1["channel_id"])
      |> Enum.reject(&(&1 in [nil, ""]))
      |> Enum.uniq()

    if channel_ids == [] do
      %{}
    else
      case Db.query(
             """
             SELECT id, hub_id, category, is_direct_message, dm_user_id, dm_user_ids
             FROM anticeil_community_channels
             WHERE id = ANY($1::varchar[])
             """,
             [channel_ids]
           ) do
        {:ok, channel_rows} -> Map.new(channel_rows, &{&1["id"], &1})
        _ -> %{}
      end
    end
  end

  defp notification_relevant?(row, context, channels) do
    hub_visible?(row["hub_id"], context.member_hub_ids) and
      notification_channel_visible?(row["channel_id"], context, channels) and
      notification_actor_visible?(row, context.friend_ids)
  end

  defp notification_channel_visible?(channel_id, context, channels) do
    cond do
      channel_id in [nil, ""] ->
        true

      true ->
        case Map.get(channels, channel_id) do
          nil ->
            false

          channel ->
            hub_visible?(channel["hub_id"], context.member_hub_ids) and
              notification_dm_peer_visible?(channel_id, channel, context)
        end
    end
  end

  defp notification_dm_peer_visible?(channel_id, channel, context) do
    if dm_member_visible?(channel["dm_user_ids"], context.user_id) do
      case dm_peer_id(channel_id, channel["dm_user_id"], context.user_id) do
        nil -> true
        peer_id -> dm_peer_visible?(channel_id, peer_id, context.friend_ids)
      end
    else
      false
    end
  end

  defp notification_actor_visible?(row, friend_ids) do
    row["type"] not in @friend_activity_types or
      MapSet.member?(friend_ids, to_string(row["actor_id"]))
  end

  defp hub_visible?(hub_id, member_hub_ids) do
    hub_id in [nil, "", @official_hub_id] or MapSet.member?(member_hub_ids, hub_id)
  end

  defp dm_row?(row) do
    channel_id = to_string(row["channel_id"])

    row["is_direct_message"] == true or row["category"] == "DIRECT MESSAGES" or
      String.starts_with?(channel_id, "dm-") or String.starts_with?(channel_id, "gdm-")
  end

  defp dm_peer_id(channel_id, dm_user_id, user_id) do
    channel_id = to_string(channel_id)
    user_id = to_string(user_id)

    if String.starts_with?(channel_id, "gdm-") do
      nil
    else
      peer_id = FriendsKv.extract_dm_peer_id(channel_id, user_id)

      cond do
        peer_id not in [nil, ""] and peer_id != user_id -> peer_id
        dm_user_id not in [nil, ""] and to_string(dm_user_id) != user_id -> to_string(dm_user_id)
        true -> nil
      end
    end
  end

  defp dm_peer_visible?(channel_id, peer_id, friend_ids) do
    MapSet.member?(friend_ids, to_string(peer_id)) or FriendsKv.kv_is_dm_accepted(channel_id)
  end

  defp dm_member_visible?(dm_member_ids, user_id) do
    member_ids = DmMembers.parse(dm_member_ids)
    member_ids == [] or to_string(user_id) in member_ids
  end

  defp add_channel_unread(counts, channel_id, count) do
    %{
      counts
      | channels: Map.update(counts.channels, channel_id, count, &(&1 + count)),
        total: counts.total + count
    }
  end

  defp add_friend_unread(counts, peer_id, count) do
    friends =
      counts.friends
      |> Map.update(peer_id, count, &(&1 + count))
      |> Map.update("dm-#{peer_id}", count, &(&1 + count))

    %{counts | friends: friends}
  end

  defp accumulate_memory_counts(user_id, counts) do
    friend_ids = MapSet.new(Friends.resolve_accepted_friend_ids(user_id))
    member_hubs = memory_member_hub_ids(user_id)
    channels = memory_channels()

    State.get(:memory_messages)
    |> case do
      map when is_map(map) -> map
      _ -> %{}
    end
    |> Enum.reduce({counts, 0}, fn {channel_id, messages}, {acc, total_dm} ->
      channel = Map.get(channels, to_string(channel_id))
      last_read = Map.get(State.get(:memory_channel_reads) || %{}, "#{user_id}_#{channel_id}", 0)

      unread =
        if(is_list(messages), do: messages, else: [])
        |> Enum.count(fn message ->
          is_map(message) and message["senderId"] != user_id and
            Anticeil.Core.Time.parse_ms(message["createdAt"]) > last_read
        end)

      cond do
        unread <= 0 ->
          {acc, total_dm}

        channel == nil ->
          {acc, total_dm}

        not memory_hub_visible?(channel, member_hubs) ->
          {acc, total_dm}

        dm_channel?(channel_id, channel) ->
          accumulate_memory_dm(channel_id, channel, unread, user_id, friend_ids, acc, total_dm)

        true ->
          accumulate_memory_hub(channel, unread, acc, total_dm)
      end
    end)
    |> then(fn {acc, total_dm} -> %{acc | anticeil: total_dm} end)
  end

  defp accumulate_memory_dm(channel_id, channel, unread, user_id, friend_ids, acc, total_dm) do
    if dm_member_visible?(channel["dmUserIds"], user_id) do
      case dm_peer_id(channel_id, channel["dmUserId"], user_id) do
        nil ->
          {add_channel_unread(acc, channel_id, unread), total_dm + unread}

        peer_id ->
          if dm_peer_visible?(channel_id, peer_id, friend_ids) do
            acc =
              acc
              |> add_channel_unread(channel_id, unread)
              |> add_friend_unread(peer_id, unread)

            {acc, total_dm + unread}
          else
            {acc, total_dm}
          end
      end
    else
      {acc, total_dm}
    end
  end

  defp accumulate_memory_hub(channel, unread, acc, total_dm) do
    hub_id = channel["hubId"] || channel["colonyId"] || @official_hub_id
    acc = add_channel_unread(acc, channel["id"], unread)

    if hub_id == @official_hub_id do
      {acc, total_dm}
    else
      {%{acc | servers: Map.update(acc.servers, hub_id, unread, &(&1 + unread))}, total_dm}
    end
  end

  defp memory_channels do
    State.get(:memory_channels)
    |> List.wrap()
    |> Enum.reduce(%{}, fn channel, acc ->
      if is_map(channel) and channel["id"] do
        Map.put(acc, to_string(channel["id"]), channel)
      else
        acc
      end
    end)
  end

  defp memory_member_hub_ids(user_id) do
    case State.get(:memory_hub_members) do
      map when is_map(map) ->
        map
        |> Enum.filter(fn {_hub_id, members} ->
          is_map(members) and Map.has_key?(members, user_id)
        end)
        |> Enum.map(fn {hub_id, _members} -> hub_id end)
        |> MapSet.new()

      _ ->
        MapSet.new()
    end
  end

  defp memory_hub_visible?(channel, member_hubs) do
    hub_id = channel["hubId"] || channel["colonyId"] || @official_hub_id
    hub_id == @official_hub_id or MapSet.member?(member_hubs, hub_id)
  end

  defp dm_channel?(channel_id, channel) do
    channel_id = to_string(channel_id)

    channel["isDirectMessage"] == true or channel["isGroupDm"] == true or
      channel["category"] == "DIRECT MESSAGES" or
      String.starts_with?(channel_id, "dm-") or String.starts_with?(channel_id, "gdm-")
  end

  defp flat_map(counts) do
    counts.servers
    |> Map.merge(counts.friends)
    |> Map.merge(counts.channels)
    |> Map.put(@official_hub_id, counts.anticeil)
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
