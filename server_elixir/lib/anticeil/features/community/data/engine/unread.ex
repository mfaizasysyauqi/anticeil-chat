defmodule Anticeil.Features.Community.Engine.Unread do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Engine.{Bootstrap}
  alias Anticeil.Features.Community.Runtime.State

  def get_unread_counts(user_id) do
    Bootstrap.ensure_tables()

    if user_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED", message: "Autentikasi diperlukan."}}
    else
      counts = %{anticeil: 0, servers: %{}, friends: %{}, channels: %{}, total: 0}

      db_result =
        case Db.query(
               """
               SELECT
                   m.channel_id,
                   c.hub_id,
                   c.category,
                   c.is_direct_message,
                   c.dm_user_id,
                   COUNT(m.id)::int AS unread_count
               FROM anticeil_community_messages m
               LEFT JOIN anticeil_community_channels c
                   ON c.id = m.channel_id
               LEFT JOIN anticeil_community_channel_reads r
                   ON r.channel_id = m.channel_id AND r.user_id = $1
               WHERE m.sender_id != $1
                 AND (r.last_read_at IS NULL OR m.created_at > r.last_read_at)
               GROUP BY m.channel_id, c.hub_id, c.category, c.is_direct_message, c.dm_user_id
               """,
               [user_id]
             ) do
          {:ok, rows} ->
            {counts, total_dm_unread} = accumulate_db_rows(rows, user_id, counts)

            unread_notifs =
              case Db.query(
                     """
                     SELECT COUNT(*)::int AS count
                     FROM anticeil_notifications
                     WHERE (user_id = $1 OR user_id = 'all')
                       AND is_read = FALSE
                     """,
                     [user_id]
                   ) do
                {:ok, [%{"count" => count} | _]} -> to_int(count)
                _ -> 0
              end

            counts = %{counts | anticeil: total_dm_unread + unread_notifs}
            {:ok, counts}

          _ ->
            nil
        end

      case db_result do
        {:ok, counts} ->
          {:ok, %{success: true, counts: counts, unreadCounts: flat_map(counts)}}

        nil ->
          memory_counts =
            State.get(:memory_messages)
            |> case do
              map when is_map(map) -> map
              _ -> %{}
            end
            |> Enum.reduce({counts, 0}, fn {channel_id, messages}, {acc, total_dm} ->
              last_read =
                Map.get(State.get(:memory_channel_reads) || %{}, "#{user_id}_#{channel_id}", 0)

              unread =
                if(is_list(messages), do: messages, else: [])
                |> Enum.count(fn message ->
                  is_map(message) and message["senderId"] != user_id and
                    Anticeil.Core.Time.parse_ms(message["createdAt"]) > last_read
                end)

              if unread > 0 do
                channels = Map.put(acc.channels, channel_id, unread)

                if String.starts_with?(channel_id, "dm-") do
                  friend_id = String.replace_prefix(channel_id, "dm-", "")

                  friends =
                    acc.friends
                    |> Map.put(friend_id, Map.get(acc.friends, friend_id, 0) + unread)
                    |> Map.put(
                      "dm-#{friend_id}",
                      Map.get(acc.friends, "dm-#{friend_id}", 0) + unread
                    )

                  {%{acc | channels: channels, friends: friends, total: acc.total + unread},
                   total_dm + unread}
                else
                  {%{acc | channels: channels, total: acc.total + unread}, total_dm}
                end
              else
                {acc, total_dm}
              end
            end)
            |> then(fn {acc, total_dm} -> %{acc | anticeil: total_dm} end)

          {:ok, %{success: true, counts: memory_counts, unreadCounts: flat_map(memory_counts)}}
      end
    end
  end

  defp accumulate_db_rows(rows, user_id, counts) do
    Enum.reduce(rows, {counts, 0}, fn r, {acc, total_dm} ->
      count = to_int(r["unread_count"])

      if count <= 0 do
        {acc, total_dm}
      else
        channel_id = r["channel_id"]
        hub_id = r["hub_id"] || "anticeil"

        is_dm =
          r["is_direct_message"] == true or r["category"] == "DIRECT MESSAGES" or
            String.starts_with?(to_string(channel_id), "dm-")

        channels = Map.update(acc.channels, channel_id, count, &(&1 + count))
        acc = %{acc | channels: channels, total: acc.total + count}

        if is_dm do
          friend_id =
            r["dm_user_id"] ||
              (String.starts_with?(to_string(channel_id), "dm-") &&
                 (String.slice(to_string(channel_id), 3..-1//1)
                  |> String.split("-")
                  |> Enum.find(&(&1 != user_id)) ||
                    String.slice(to_string(channel_id), 3..-1//1)
                    |> String.split("-")
                    |> List.first()))

          if friend_id do
            friends =
              acc.friends
              |> Map.update(friend_id, count, &(&1 + count))
              |> Map.update("dm-#{friend_id}", count, &(&1 + count))

            {%{acc | friends: friends}, total_dm + count}
          else
            {acc, total_dm + count}
          end
        else
          if hub_id != "anticeil" do
            servers = Map.update(acc.servers, hub_id, count, &(&1 + count))
            {%{acc | servers: servers}, total_dm}
          else
            {acc, total_dm}
          end
        end
      end
    end)
  end

  defp flat_map(counts) do
    counts.servers
    |> Map.merge(counts.friends)
    |> Map.merge(counts.channels)
    |> Map.put(:anticeil, counts.anticeil)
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
