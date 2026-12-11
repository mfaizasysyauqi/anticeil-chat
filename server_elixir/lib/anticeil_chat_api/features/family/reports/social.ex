defmodule AnticeilChatApi.Features.Family.Reports.Social do
  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Family.Utils

  def load_new_friends(target_member_id, since_iso) do
    db_result =
      case Db.query(
             """
             SELECT friend_id, friend_name, friend_username, friend_avatar, created_at
             FROM anticeil_friends
             WHERE user_id = $1 AND created_at >= $2::timestamptz
             ORDER BY created_at DESC LIMIT 30
             """,
             [target_member_id, Utils.to_db_time(since_iso)]
           ) do
        {:ok, rows} ->
          Enum.map(rows, fn r ->
            %{
              id: r["friend_id"],
              name: r["friend_name"],
              username: r["friend_username"] || r["friend_id"],
              avatarUrl: r["friend_avatar"] || nil,
              addedAt:
                (r["created_at"] && Time.to_js_iso(r["created_at"])) || Utils.now_iso_fallback()
            }
          end)

        _ ->
          nil
      end

    db_result ||
      case Kv.get("community_friends_#{target_member_id}", []) do
        list when is_list(list) ->
          list
          |> Enum.filter(&(&1["createdAt"] in [nil, ""] or &1["createdAt"] >= since_iso))
          |> Enum.take(30)
          |> Enum.map(fn f ->
            %{
              id: f["friendId"] || f["id"],
              name: f["friendName"] || f["name"] || f["id"],
              username: f["friendUsername"] || f["username"] || f["friendId"] || f["id"],
              avatarUrl: f["friendAvatar"] || f["avatar"] || nil,
              addedAt: f["createdAt"] || since_iso
            }
          end)

        _ ->
          []
      end
  end

  def load_colonies(target_member_id, since_iso) do
    db_result =
      case Db.query(
             """
             SELECT h.id, h.name, h.icon_url, h.color, h.initials, m.joined_at,
                    (SELECT COUNT(*)::int FROM anticeil_community_members cm WHERE cm.hub_id = h.id) AS members_count,
                    (SELECT COUNT(*)::int FROM anticeil_community_messages msg
                     INNER JOIN anticeil_community_channels ch ON ch.id = msg.channel_id
                     WHERE ch.hub_id = h.id AND msg.sender_id = $1 AND msg.created_at >= $2::timestamptz) AS recent_messages
             FROM anticeil_community_members m
             INNER JOIN anticeil_community_hubs h ON h.id = m.hub_id
             WHERE m.user_id = $1 AND h.id != 'anticeil'
             ORDER BY recent_messages DESC, m.joined_at DESC
             LIMIT 30
             """,
             [target_member_id, Utils.to_db_time(since_iso)]
           ) do
        {:ok, rows} ->
          Enum.map(rows, fn r ->
            joined_at = r["joined_at"] && Time.to_js_iso(r["joined_at"])

            %{
              id: r["id"],
              name: r["name"],
              iconUrl: r["icon_url"] || nil,
              color: r["color"] || nil,
              initials:
                r["initials"] || (r["name"] && String.slice(String.upcase(r["name"]), 0, 2)) ||
                  "C",
              membersCount: max(1, to_int(r["members_count"], 1)),
              recentMessageCount: to_int(r["recent_messages"], 0),
              joinedAt: joined_at,
              isRecentJoin: joined_at != nil and joined_at >= since_iso
            }
          end)

        _ ->
          nil
      end

    db_result ||
      case Kv.get("colony_hubs_kv", []) do
        hubs when is_list(hubs) ->
          kv_mem =
            case Kv.get("colony_members_kv", %{}) do
              %{} = map -> map
              _ -> %{}
            end

          hubs
          |> Enum.filter(fn h ->
            h["id"] not in [nil, "", "anticeil"] and
              (h["ownerId"] == target_member_id or
                 get_in(kv_mem, [h["id"], target_member_id]) != nil)
          end)
          |> Enum.take(30)
          |> Enum.map(fn h ->
            created_at = h["createdAt"]

            %{
              id: h["id"],
              name: h["name"] || h["id"],
              iconUrl: h["iconUrl"] || nil,
              color: h["color"] || nil,
              initials:
                h["initials"] || (h["name"] && String.slice(String.upcase(h["name"]), 0, 2)) ||
                  "C",
              membersCount: max(length(Map.keys(kv_mem[h["id"]] || %{})), 1),
              recentMessageCount: 0,
              joinedAt: created_at,
              isRecentJoin: created_at != nil and created_at >= since_iso
            }
          end)

        _ ->
          []
      end
  end

  def load_messaged_peers(target_member_id, since_iso) do
    peer_map = %{}

    case Db.query(
           """
           SELECT channel_id, COUNT(*)::int AS msg_count, MAX(created_at) AS last_at
           FROM anticeil_community_messages
           WHERE sender_id = $1
             AND channel_id LIKE 'dm-%'
             AND created_at >= $2::timestamptz
           GROUP BY channel_id
           ORDER BY last_at DESC
           LIMIT 30
           """,
           [target_member_id, Utils.to_db_time(since_iso)]
         ) do
      {:ok, rows} ->
        channel_entries =
          Enum.flat_map(rows, fn row ->
            ch_id = to_string(row["channel_id"] || "")

            rest =
              if String.starts_with?(ch_id, "dm-"), do: String.slice(ch_id, 3..-1//1), else: ch_id

            peer_id =
              cond do
                String.contains?(rest, "#{target_member_id}-") ->
                  String.replace(rest, "#{target_member_id}-", "")

                String.ends_with?(rest, "-#{target_member_id}") ->
                  String.slice(rest, 0, String.length(rest) - String.length(target_member_id) - 1)

                true ->
                  parts = rest |> String.split("-") |> Enum.reject(&(&1 == ""))
                  Enum.find(parts, &(&1 != target_member_id)) || List.first(parts) || ch_id
              end

            if peer_id != "" and peer_id != target_member_id do
              [
                %{
                  peerId: peer_id,
                  msgCount: to_int(row["msg_count"], 0),
                  lastAt: (row["last_at"] && Time.to_js_iso(row["last_at"])) || since_iso
                }
              ]
            else
              []
            end
          end)

        peer_map =
          Enum.reduce(channel_entries, peer_map, fn ce, acc ->
            prev =
              Map.get(acc, ce.peerId, %{
                peerId: ce.peerId,
                name: ce.peerId,
                username: ce.peerId,
                avatarUrl: nil,
                messageCount: 0,
                callCount: 0,
                callMinutes: 0,
                lastInteractionAt: ce.lastAt
              })

            prev = %{
              prev
              | messageCount: prev.messageCount + ce.msgCount,
                lastInteractionAt:
                  if(ce.lastAt > prev.lastInteractionAt,
                    do: ce.lastAt,
                    else: prev.lastInteractionAt
                  )
            }

            Map.put(acc, ce.peerId, prev)
          end)

        peer_id_set = channel_entries |> Enum.map(& &1.peerId) |> Enum.uniq()

        Enum.reduce(peer_id_set, peer_map, fn pid, acc ->
          u = Utils.resolve_user_summary_by_id(pid)

          case Map.get(acc, pid) do
            nil ->
              acc

            cur ->
              Map.put(acc, pid, %{
                cur
                | name: u.name,
                  username: u.username,
                  avatarUrl: u.avatarUrl
              })
          end
        end)

      _ ->
        peer_map
    end
  end

  def load_call_stats(target_member_id, since_iso, peer_map) do
    case Db.query(
           """
           SELECT id, peer_id, peer_name, peer_avatar, duration, is_dm, is_video, colony_id, hub_name, COALESCE(timestamp, created_at) AS at
           FROM anticeil_call_logs
           WHERE user_id = $1 AND COALESCE(timestamp, created_at) >= $2::timestamptz
           ORDER BY COALESCE(timestamp, created_at) DESC
           LIMIT 100
           """,
           [target_member_id, Utils.to_db_time(since_iso)]
         ) do
      {:ok, call_rows} ->
        Enum.reduce(
          call_rows,
          %{
            totalCallsCount: length(call_rows),
            dmVoiceMinutes: 0,
            colonyVoiceMinutes: 0,
            peerMap: peer_map
          },
          fn c, acc ->
            secs = Utils.parse_duration_to_seconds(c["duration"])
            mins = if secs > 0, do: max(1, round(secs / 60)), else: 0

            acc =
              if c["is_dm"] == false or c["colony_id"] != nil do
                %{acc | colonyVoiceMinutes: acc.colonyVoiceMinutes + mins}
              else
                %{acc | dmVoiceMinutes: acc.dmVoiceMinutes + mins}
              end

            pid = to_string(c["peer_id"] || c["peer_name"] || "")

            if pid != "" and c["is_dm"] != false do
              at_iso = (c["at"] && Time.to_js_iso(c["at"])) || since_iso

              prev =
                Map.get(acc.peerMap, pid, %{
                  peerId: pid,
                  name: c["peer_name"] || pid,
                  username: pid,
                  avatarUrl: c["peer_avatar"] || nil,
                  messageCount: 0,
                  callCount: 0,
                  callMinutes: 0,
                  lastInteractionAt: at_iso
                })

              prev = %{
                prev
                | callCount: prev.callCount + 1,
                  callMinutes: prev.callMinutes + mins,
                  avatarUrl:
                    if(prev.avatarUrl == nil and c["peer_avatar"] != nil,
                      do: c["peer_avatar"],
                      else: prev.avatarUrl
                    ),
                  lastInteractionAt:
                    if(at_iso > prev.lastInteractionAt, do: at_iso, else: prev.lastInteractionAt)
              }

              %{acc | peerMap: Map.put(acc.peerMap, pid, prev)}
            else
              acc
            end
          end
        )

      _ ->
        kv_calls = Kv.get("colony_call_logs_kv", [])

        Enum.reduce(
          if(is_list(kv_calls), do: kv_calls, else: []),
          %{totalCallsCount: 0, dmVoiceMinutes: 0, colonyVoiceMinutes: 0, peerMap: peer_map},
          fn c, acc ->
            if c["userId"] == target_member_id do
              at_iso = c["timestamp"] || c["createdAt"] || since_iso

              if at_iso < since_iso do
                acc
              else
                mins =
                  if c["duration"],
                    do: max(1, round(Utils.parse_duration_to_seconds(c["duration"]) / 60)),
                    else: 0

                acc =
                  if c["isDm"] == false or c["colonyId"] != nil do
                    %{acc | colonyVoiceMinutes: acc.colonyVoiceMinutes + mins}
                  else
                    %{acc | dmVoiceMinutes: acc.dmVoiceMinutes + mins}
                  end

                %{acc | totalCallsCount: acc.totalCallsCount + 1}
              end
            else
              acc
            end
          end
        )
    end
  end

  defp to_int(value, default) do
    case value do
      nil ->
        default

      int when is_integer(int) ->
        int

      float when is_float(float) ->
        trunc(float)

      binary when is_binary(binary) ->
        case Integer.parse(binary) do
          {int, _} -> int
          :error -> default
        end

      _ ->
        default
    end
  end
end
