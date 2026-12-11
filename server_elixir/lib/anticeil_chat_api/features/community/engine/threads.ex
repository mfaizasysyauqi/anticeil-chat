defmodule AnticeilChatApi.Features.Community.Engine.Threads do
  alias AnticeilChatApi.Core.{Db, Time}
  alias AnticeilChatApi.Features.Community.Engine.{Bootstrap, KvParity}
  alias AnticeilChatApi.Features.Community.Automod
  alias AnticeilChatApi.Features.Community.Moderation.{Messages, Safety}
  alias AnticeilChatApi.Features.Media.Retention.Attachments
  alias AnticeilChatApi.Realtime

  def get_threads(caller_id, channel_id, search \\ nil) do
    Bootstrap.ensure_tables()

    case Messages.verify_channel_access(caller_id, channel_id) do
      %{ok: false} = access ->
        {:error, access[:status] || 403, %{error: access[:error], message: access[:message]}}

      _ ->
        db_threads =
          case query_threads(channel_id, search) do
            {:ok, rows} -> Enum.map(rows, &map_thread/1)
            _ -> nil
          end

        {:ok, db_threads || KvParity.list_threads_kv(channel_id, search)}
    end
  end

  defp query_threads(channel_id, search) do
    base = "SELECT * FROM anticeil_community_threads WHERE channel_id = $1"

    if search in [nil, ""] do
      Db.query(base <> " ORDER BY last_message_at DESC", [channel_id])
    else
      Db.query(base <> " AND LOWER(name) LIKE $2 ORDER BY last_message_at DESC", [
        channel_id,
        "%#{String.downcase(to_string(search))}%"
      ])
    end
  end

  defp map_thread(r) do
    %{
      "id" => r["id"],
      "channelId" => r["channel_id"],
      "name" => r["name"],
      "creatorId" => r["creator_id"],
      "creatorName" => r["creator_name"],
      "creatorAvatar" => r["creator_avatar"],
      "messageCount" => to_int(r["message_count"]),
      "lastMessageAt" => Time.to_js_iso(r["last_message_at"]),
      "createdAt" => Time.to_js_iso(r["created_at"])
    }
  end

  def create_thread(caller_id, channel_id, body) do
    Bootstrap.ensure_tables()

    case Messages.verify_channel_access(caller_id, channel_id) do
      %{ok: false} = access ->
        {:error, access[:status] || 403, %{error: access[:error], message: access[:message]}}

      _ ->
        name = body["name"]
        creator_name = body["creatorName"] || "User"
        creator_avatar = body["creatorAvatar"]
        initial_message = body["initialMessage"] || ""

        if name in [nil, ""] do
          {:error, 400, %{"message" => "Thread name is required"}}
        else
          do_create_thread(
            caller_id,
            channel_id,
            name,
            creator_name,
            creator_avatar,
            initial_message
          )
        end
    end
  end

  defp do_create_thread(
         caller_id,
         channel_id,
         name,
         creator_name,
         creator_avatar,
         initial_message
       ) do
    id = "thread_#{System.system_time(:millisecond)}_#{random_suffix()}"
    safety_ctx = Safety.load_colony_safety_context(nil, channel_id)

    safety_block =
      if safety_ctx.hubId do
        hub_row = safety_ctx.hubRow
        owner_id = hub_row && (hub_row["owner_id"] || hub_row["ownerId"])

        creator_role =
          cond do
            owner_id && to_string(owner_id) == caller_id -> "owner"
            true -> member_role(safety_ctx.hubId, caller_id, "member")
          end

        case Automod.evaluate_colony_safety_content(safety_ctx.hubId, %{
               hubId: safety_ctx.hubId,
               channelId: channel_id,
               senderId: caller_id,
               senderName: creator_name,
               senderRole: creator_role,
               content: String.trim("#{name} #{initial_message}")
             }) do
          %{allowed: false} = block -> block
          _ -> nil
        end
      end

    if safety_block do
      {:error, safety_block.status,
       %{error: safety_block.error, rule: safety_block[:rule], message: safety_block.message}}
    else
      now_dt = DateTime.utc_now()
      now = Time.to_js_iso(now_dt)

      thread = %{
        "id" => id,
        "channelId" => channel_id,
        "name" => String.trim(name),
        "creatorId" => caller_id,
        "creatorName" => creator_name,
        "creatorAvatar" => creator_avatar,
        "messageCount" => if(initial_message == "", do: 0, else: 1),
        "lastMessageAt" => now,
        "createdAt" => now
      }

      case Db.query(
             "INSERT INTO anticeil_community_threads (id, channel_id, name, creator_id, creator_name, creator_avatar, message_count, last_message_at, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
             [
               id,
               channel_id,
               thread["name"],
               caller_id,
               creator_name,
               creator_avatar,
               thread["messageCount"],
               now_dt,
               now_dt,
               now_dt
             ]
           ) do
        {:ok, _} ->
          if initial_message != "" do
            Db.query(
              "INSERT INTO anticeil_community_thread_messages (id, thread_id, channel_id, sender_id, sender_name, sender_avatar, content, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
              [
                "msg_th_#{System.system_time(:millisecond)}_#{random_suffix()}",
                id,
                channel_id,
                caller_id,
                creator_name,
                creator_avatar,
                initial_message,
                now_dt
              ]
            )
          end

        _ ->
          :ok
      end

      KvParity.create_thread_kv(channel_id, thread, initial_message)
      Realtime.emit_global("COMMUNITY_THREAD_CREATED", thread)
      {:ok, thread}
    end
  end

  def get_thread_messages(caller_id, thread_id) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, "", "default-user"] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      thread_channel =
        case Db.query("SELECT channel_id FROM anticeil_community_threads WHERE id = $1 LIMIT 1", [
               thread_id
             ]) do
          {:ok, [%{"channel_id" => channel_id} | _]} when not is_nil(channel_id) -> channel_id
          _ -> nil
        end

      access_block =
        if thread_channel do
          case Messages.verify_channel_access(caller_id, thread_channel) do
            %{ok: false} = access -> {access[:status] || 403, access[:error], access[:message]}
            _ -> nil
          end
        end

      if access_block do
        {status, error, message} = access_block
        {:error, status, %{error: error, message: message}}
      else
        db_messages =
          case Db.query(
                 "SELECT * FROM anticeil_community_thread_messages WHERE thread_id = $1 ORDER BY created_at ASC",
                 [thread_id]
               ) do
            {:ok, rows} ->
              rows
              |> Enum.map(&map_thread_message/1)
              |> Attachments.enrich_messages_with_retention()

            _ ->
              nil
          end

        {:ok,
         db_messages ||
           KvParity.list_thread_messages_kv(thread_id)
           |> Attachments.enrich_messages_with_retention()}
      end
    end
  end

  defp map_thread_message(r) do
    %{
      "id" => r["id"],
      "threadId" => r["thread_id"],
      "channelId" => r["channel_id"],
      "senderId" => r["sender_id"],
      "senderName" => r["sender_name"],
      "senderAvatar" => r["sender_avatar"],
      "senderRole" => r["sender_role"] || "member",
      "content" => r["content"],
      "attachments" => parse_json(r["attachments"], []),
      "reactions" => parse_json(r["reactions"], %{}),
      "superReactions" => parse_json(r["super_reactions"], %{}),
      "createdAt" => Time.to_js_iso(r["created_at"])
    }
  end

  def send_thread_message(caller_id, thread_id, body) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, "", "default-user"] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      channel_id = body["channelId"]

      channel_id =
        if channel_id in [nil, ""] do
          case Db.query(
                 "SELECT channel_id FROM anticeil_community_threads WHERE id = $1 LIMIT 1",
                 [thread_id]
               ) do
            {:ok, [%{"channel_id" => resolved} | _]} -> resolved
            _ -> nil
          end
        else
          channel_id
        end

      access_block =
        if channel_id do
          case Messages.verify_channel_access(caller_id, channel_id) do
            %{ok: false} = access -> {access[:status] || 403, access[:error], access[:message]}
            _ -> nil
          end
        end

      if access_block do
        {status, error, message} = access_block
        {:error, status, %{error: error, message: message}}
      else
        do_send_thread_message(caller_id, thread_id, channel_id, body)
      end
    end
  end

  defp do_send_thread_message(caller_id, thread_id, channel_id, body) do
    content = body["content"] || ""
    sender_name = body["senderName"] || "User"
    sender_avatar = body["senderAvatar"]
    sender_role = body["senderRole"] || "member"
    attachments = if is_list(body["attachments"]), do: body["attachments"], else: []
    id = "msg_th_#{System.system_time(:millisecond)}_#{random_suffix()}"
    now = Time.now_iso()

    safety_ctx = Safety.load_colony_safety_context(nil, channel_id)
    resolved_hub_id = safety_ctx.hubId

    safety_block =
      if resolved_hub_id do
        hub_row = safety_ctx.hubRow
        owner_id = hub_row && (hub_row["owner_id"] || hub_row["ownerId"])

        real_role =
          cond do
            owner_id && to_string(owner_id) == caller_id -> "owner"
            true -> member_role(resolved_hub_id, caller_id, sender_role)
          end

        case Automod.evaluate_colony_safety_content(resolved_hub_id, %{
               hubId: resolved_hub_id,
               channelId: channel_id,
               senderId: caller_id,
               senderName: sender_name,
               senderRole: real_role,
               content: content,
               attachments: attachments
             }) do
          %{allowed: false} = block -> block
          _ -> nil
        end
      end

    if safety_block do
      {:error, safety_block.status,
       %{error: safety_block.error, rule: safety_block[:rule], message: safety_block.message}}
    else
      msg = %{
        "id" => id,
        "threadId" => thread_id,
        "channelId" => channel_id,
        "senderId" => caller_id,
        "senderName" => sender_name,
        "senderAvatar" => sender_avatar,
        "senderRole" => sender_role,
        "content" => content,
        "attachments" => attachments,
        "reactions" => %{},
        "replyTo" => body["replyTo"] || nil,
        "createdAt" => now
      }

      enriched_attachments =
        Attachments.register_message_media_attachments(%{
          channelId: channel_id || "",
          hubId: resolved_hub_id,
          messageId: id,
          senderId: caller_id,
          attachments: attachments
        })

      msg = Map.put(msg, "attachments", enriched_attachments)

      case Db.query(
             "INSERT INTO anticeil_community_thread_messages (id, thread_id, channel_id, sender_id, sender_name, sender_avatar, sender_role, content, attachments, reactions, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)",
             [
               id,
               thread_id,
               channel_id || "",
               caller_id,
               sender_name,
               sender_avatar,
               sender_role,
               msg["content"],
               Jason.encode!(msg["attachments"]),
               Jason.encode!(%{}),
               DateTime.utc_now()
             ]
           ) do
        {:ok, _} ->
          Db.query(
            "UPDATE anticeil_community_threads SET message_count = message_count + 1, last_message_at = $1, updated_at = $1 WHERE id = $2",
            [DateTime.utc_now(), thread_id]
          )

        _ ->
          :ok
      end

      KvParity.append_thread_message_kv(thread_id, msg, channel_id)
      Realtime.emit_global("COMMUNITY_THREAD_MESSAGE_CREATED", msg)
      {:ok, msg}
    end
  end

  defp member_role(hub_id, user_id, fallback) do
    case Db.query(
           "SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
           [
             hub_id,
             user_id
           ]
         ) do
      {:ok, [row | _]} -> row["role"] || fallback
      _ -> fallback
    end
  end

  defp parse_json(value, fallback) do
    cond do
      is_binary(value) ->
        case Jason.decode(value) do
          {:ok, decoded} -> decoded
          _ -> fallback
        end

      value in [nil] ->
        fallback

      true ->
        value
    end
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 5)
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

