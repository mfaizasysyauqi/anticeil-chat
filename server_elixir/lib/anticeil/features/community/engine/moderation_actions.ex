defmodule Anticeil.Features.Community.Engine.ModerationActions do
  alias Anticeil.Core.{Db, Kv, Time}
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Features.Community.Engine.{Bootstrap, Users}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Moderation.Permissions

  def get_bans(caller_id, hub_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "ban_members") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        case Db.query(
               "SELECT * FROM anticeil_community_bans WHERE hub_id = $1 ORDER BY created_at DESC",
               [hub_id]
             ) do
          {:ok, rows} ->
            {:ok,
             Enum.map(rows, fn r ->
               %{
                 "id" => r["id"],
                 "hubId" => r["hub_id"],
                 "userId" => r["user_id"],
                 "userName" => r["user_name"] || "Pengguna",
                 "userEmail" => r["user_email"] || "",
                 "reason" => r["reason"] || "",
                 "bannedByName" => r["banned_by_name"] || "Admin",
                 "createdAt" => Time.to_js_iso(r["created_at"])
               }
             end)}

          _ ->
            memory_bans = (State.get(:memory_bans) || %{})[hub_id] || []
            {:ok, memory_bans}
        end
    end
  end

  def create_ban(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()
    user_id = body["userId"]

    if user_id in [nil, ""] do
      {:error, 400, %{message: "User ID is required"}}
    else
      case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "ban_members",
             target_user_id: user_id,
             require_2fa_check: true
           ) do
        {:error, error} ->
          {:error, error.status, %{error: error.error, message: error.message}}

        {:ok, _} ->
          reason = body["reason"] || "Melanggar aturan komunitas"
          actor_name = Users.get_profile(caller_id)["name"] || "Admin"
          target_display = body["userName"] || Users.resolve_member_display_name(user_id)
          id = "ban_#{System.system_time(:millisecond)}_#{random_suffix()}"
          clean_days = body |> Map.get("deleteMessageDays", 0) |> to_int() |> max(0) |> min(7)
          now_iso = Time.now_iso()

          ban = %{
            "id" => id,
            "hubId" => hub_id,
            "userId" => user_id,
            "userName" => target_display,
            "userEmail" => body["userEmail"] || "",
            "reason" => reason,
            "bannedByName" => actor_name,
            "deleteMessageDays" => clean_days,
            "createdAt" => now_iso
          }

          Db.query(
            """
            INSERT INTO anticeil_community_bans (id, hub_id, user_id, user_name, user_email, reason, banned_by_name, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            ON CONFLICT (hub_id, user_id) DO UPDATE SET reason = $6
            """,
            [
              id,
              hub_id,
              user_id,
              ban["userName"],
              ban["userEmail"],
              reason,
              actor_name,
              DateTime.utc_now()
            ]
          )

          Db.query("DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2", [
            hub_id,
            user_id
          ])

          State.update(:memory_bans, fn bans ->
            bans = if is_map(bans), do: bans, else: %{}
            list = Map.get(bans, hub_id, [])

            Map.put(bans, hub_id, [
              ban | Enum.reject(list, &(is_map(&1) and &1["userId"] == user_id))
            ])
          end)

          State.update(:memory_hub_members, fn members ->
            members = if is_map(members), do: members, else: %{}
            hub_members = Map.get(members, hub_id, %{})
            Map.put(members, hub_id, Map.delete(hub_members, user_id))
          end)

          persist_store("members", State.get(:memory_hub_members))
          persist_store("bans", State.get(:memory_bans))

          deleted_count =
            if clean_days > 0 do
              delete_user_messages_in_hub(hub_id, user_id, clean_days)
            else
              0
            end

          Audit.action(caller_id, hub_id, "MEMBER_BAN", ban["userName"], %{
            "_targetId" => user_id,
            "reason" => reason,
            "deleteMessageDays" => clean_days,
            "deletedMessagesCount" => deleted_count
          })

          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_USER_BANNED", %{
            "hubId" => hub_id,
            "userId" => user_id
          })

          {:ok, 201, Map.put(ban, "deletedMessagesCount", deleted_count)}
      end
    end
  end

  def delete_ban(caller_id, hub_id, user_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "ban_members",
           require_2fa_check: true
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        Db.query(
          "DELETE FROM anticeil_community_bans WHERE hub_id = $1 AND (user_id = $2 OR id = $2)",
          [
            hub_id,
            user_id
          ]
        )

        State.update(:memory_bans, fn bans ->
          bans = if is_map(bans), do: bans, else: %{}
          list = Map.get(bans, hub_id, [])

          Map.put(
            bans,
            hub_id,
            Enum.reject(list, &(is_map(&1) and (&1["userId"] == user_id or &1["id"] == user_id)))
          )
        end)

        persist_store("bans", State.get(:memory_bans))

        Audit.action(
          caller_id,
          hub_id,
          "MEMBER_UNBAN",
          Users.resolve_member_display_name(user_id),
          %{
            "_targetId" => user_id
          }
        )

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_USER_UNBANNED", %{
          "hubId" => hub_id,
          "userId" => user_id
        })

        {:ok, %{success: true, userId: user_id}}
    end
  end

  def get_timeouts(caller_id, hub_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "timeout_members") do
      {:error, error} -> {:error, error.status, %{error: error.error, message: error.message}}
      {:ok, _} -> {:ok, list_active_timeouts(hub_id)}
    end
  end

  def timeout_member(caller_id, hub_id, user_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "timeout_members",
           target_user_id: user_id,
           require_2fa_check: true
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        duration =
          if body["durationSeconds"] == nil, do: 300, else: to_int(body["durationSeconds"])

        timeout =
          set_timeout(hub_id, user_id, duration, to_string(body["reason"] || ""), caller_id)

        {:ok, %{success: true, hubId: hub_id, userId: user_id, timeout: timeout}}
    end
  end

  def remove_timeout(caller_id, hub_id, user_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "timeout_members",
           target_user_id: user_id,
           require_2fa_check: true
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        set_timeout(hub_id, user_id, 0, "", caller_id)
        {:ok, %{success: true, hubId: hub_id, userId: user_id, timeout: nil}}
    end
  end

  def get_audit_log(caller_id, hub_id, query \\ %{}) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "view_audit_log") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        limit = max(1, to_int(query["limit"] || 50))
        offset = max(0, to_int(query["offset"] || 0))
        {:ok, query_audit_logs(hub_id, query, limit, offset)}
    end
  end

  def get_stats(caller_id, hub_id) do
    Bootstrap.ensure_tables()

    permission_block =
      if hub_id not in [nil, "", "anticeil"] do
        case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "view_audit_log") do
          {:ok, _} -> nil
          {:error, error} -> {error.status, error.error, error.message}
        end
      end

    if permission_block do
      {status, error, message} = permission_block
      {:error, status, %{error: error, message: message}}
    else
      {:ok, compute_stats(hub_id)}
    end
  end

  defp compute_stats(hub_id) do
    channels =
      case Db.query(
             "SELECT id, name FROM anticeil_community_channels WHERE hub_id = $1 AND (is_direct_message = false OR is_direct_message IS NULL)",
             [hub_id]
           ) do
        {:ok, rows} -> rows
        _ -> []
      end

    total_channels = length(channels)

    total_members =
      case Db.query(
             "SELECT COUNT(DISTINCT user_id)::int AS cnt FROM anticeil_community_members WHERE hub_id = $1",
             [
               hub_id
             ]
           ) do
        {:ok, [row | _]} -> to_int(row["cnt"])
        _ -> 0
      end

    total_bots =
      case Db.query(
             "SELECT COUNT(*)::int AS cnt FROM anticeil_colony_apps WHERE hub_id = $1 AND enabled = true",
             [
               hub_id
             ]
           ) do
        {:ok, [row | _]} -> to_int(row["cnt"])
        _ -> 0
      end

    channel_ids = Enum.map(channels, & &1["id"])

    message_rows =
      if channel_ids == [] do
        []
      else
        case Db.query(
               "SELECT channel_id, sender_role, count(*)::int as count FROM anticeil_community_messages WHERE channel_id = ANY($1) GROUP BY channel_id, sender_role",
               [channel_ids]
             ) do
          {:ok, rows} -> rows
          _ -> []
        end
      end

    per_channel =
      Enum.reduce(message_rows, %{}, fn row, acc ->
        Map.update(acc, row["channel_id"], to_int(row["count"]), &(&1 + to_int(row["count"])))
      end)

    total_messages = per_channel |> Map.values() |> Enum.sum()

    bot_messages =
      message_rows
      |> Enum.filter(&(&1["sender_role"] == "bot"))
      |> Enum.reduce(0, fn row, acc -> acc + to_int(row["count"]) end)

    channel_activity =
      channels
      |> Enum.map(fn ch ->
        %{
          "channelId" => ch["id"],
          "channelName" => ch["name"],
          "messageCount" => Map.get(per_channel, ch["id"], 0)
        }
      end)
      |> Enum.sort_by(& &1["messageCount"], :desc)

    %{
      totalMessages: total_messages,
      totalChannels: total_channels,
      totalMembers: total_members,
      totalBots: total_bots,
      botMessages: bot_messages,
      channelActivity: channel_activity
    }
  end

  defp query_audit_logs(hub_id, query, limit, offset) do
    {where, params} = audit_where(hub_id, query)

    sql = """
    SELECT * FROM anticeil_community_audit_log
    WHERE #{Enum.join(where, " AND ")}
    ORDER BY created_at DESC
    LIMIT $#{length(params) + 1} OFFSET $#{length(params) + 2}
    """

    items =
      case Db.query(sql, params ++ [limit, offset]) do
        {:ok, rows} ->
          Enum.map(rows, fn r ->
            %{
              "id" => r["id"],
              "hubId" => r["hub_id"],
              "action" => r["action"],
              "actorId" => r["actor_id"],
              "actorName" => r["actor_name"],
              "actorAvatar" => r["actor_avatar"],
              "targetId" => r["target_id"],
              "targetName" => r["target_name"],
              "details" => parse_json(r["details"], %{}),
              "createdAt" => Time.to_js_iso(r["created_at"])
            }
          end)

        _ ->
          []
      end

    total =
      case Db.query(
             "SELECT COUNT(*)::int AS cnt FROM anticeil_community_audit_log WHERE #{Enum.join(where, " AND ")}",
             params
           ) do
        {:ok, [row | _]} -> to_int(row["cnt"])
        _ -> length(items)
      end

    items =
      if items == [] and total == 0, do: kv_audit_fallback(hub_id, query, limit), else: items

    %{items: items, total: max(total, length(items))}
  end

  defp audit_where(hub_id, query) do
    where = ["hub_id = $1"]
    params = [hub_id]

    {where, params} =
      if query["userId"] not in [nil, ""] do
        {where ++ ["(actor_id = $#{length(params) + 1} OR target_id = $#{length(params) + 1})"],
         params ++ [query["userId"]]}
      else
        {where, params}
      end

    {where, params} =
      if query["action"] not in [nil, ""] do
        {where ++ ["action = $#{length(params) + 1}"], params ++ [query["action"]]}
      else
        {where, params}
      end

    {where, params} =
      if query["q"] not in [nil, ""] do
        idx = length(params) + 1
        like = "%#{query["q"]}%"

        {where ++
           [
             "(actor_name ILIKE $#{idx} OR target_name ILIKE $#{idx} OR action ILIKE $#{idx})"
           ], params ++ [like]}
      else
        {where, params}
      end

    {where, params}
  end

  defp kv_audit_fallback(hub_id, query, limit) do
    Kv.get("colony_audit_log_#{hub_id}", [])
    |> List.wrap()
    |> Enum.filter(fn entry ->
      is_map(entry) and
        (query["action"] in [nil, ""] or entry["action"] == query["action"]) and
        (query["userId"] in [nil, ""] or entry["actorId"] == query["userId"] or
           entry["targetId"] == query["userId"])
    end)
    |> Enum.take(limit)
  end

  defp list_active_timeouts(hub_id) do
    from_db =
      case Db.query(
             "SELECT user_id, communication_disabled_until, timeout_reason FROM anticeil_community_members WHERE hub_id = $1 AND communication_disabled_until > NOW()",
             [hub_id]
           ) do
        {:ok, rows} ->
          Enum.map(rows, fn r ->
            %{
              "hubId" => hub_id,
              "userId" => r["user_id"],
              "until" => Time.to_js_iso(r["communication_disabled_until"]),
              "reason" => r["timeout_reason"] || nil,
              "updatedAt" => Time.now_iso()
            }
          end)

        _ ->
          []
      end

    if from_db != [] do
      from_db
    else
      case Kv.get("colony_timeouts_kv_#{hub_id}", %{}) do
        %{} = map ->
          map
          |> Enum.filter(fn {_uid, rec} ->
            is_map(rec) and Time.parse_ms(rec["until"]) > System.system_time(:millisecond)
          end)
          |> Enum.map(fn {_uid, rec} -> rec end)

        _ ->
          []
      end
    end
  end

  defp set_timeout(hub_id, user_id, duration_seconds, reason, _moderator_id) do
    seconds = max(0, to_int(duration_seconds))

    Db.query(
      """
      UPDATE anticeil_community_members
      SET communication_disabled_until = CASE WHEN $3 > 0 THEN NOW() + make_interval(secs => $3) ELSE NULL END,
          timeout_reason = $4
      WHERE hub_id = $1 AND user_id = $2
      """,
      [hub_id, user_id, seconds, reason]
    )

    record =
      if seconds > 0 do
        %{
          "hubId" => hub_id,
          "userId" => user_id,
          "until" => DateTime.utc_now() |> DateTime.add(seconds, :second) |> Time.to_js_iso(),
          "reason" => reason,
          "updatedAt" => Time.now_iso()
        }
      end

    Kv.set("colony_timeouts_kv_#{hub_id}", update_timeout_kv(hub_id, user_id, record))
    record
  end

  defp update_timeout_kv(hub_id, user_id, record) do
    existing =
      case Kv.get("colony_timeouts_kv_#{hub_id}", %{}) do
        %{} = map -> map
        _ -> %{}
      end

    if record do
      Map.put(existing, user_id, record)
    else
      Map.delete(existing, user_id)
    end
  end

  defp delete_user_messages_in_hub(hub_id, user_id, days) do
    case Db.query(
           """
           DELETE FROM anticeil_community_messages
           WHERE sender_id = $1
             AND channel_id IN (SELECT id FROM anticeil_community_channels WHERE hub_id = $2)
             AND created_at >= NOW() - make_interval(days => $3)
           RETURNING id
           """,
           [user_id, hub_id, days]
         ) do
      {:ok, rows} -> length(rows)
      _ -> 0
    end
  end

  defp persist_store(name, data) do
    Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(name, data)
  end

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, fallback), do: value || fallback

  defp random_suffix do
    :crypto.strong_rand_bytes(2) |> Base.encode16(case: :lower) |> String.slice(0, 4)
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
