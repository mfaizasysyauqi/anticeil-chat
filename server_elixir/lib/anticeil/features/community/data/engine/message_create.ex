defmodule Anticeil.Features.Community.Engine.MessageCreate do
  alias Anticeil.Core.Db
  alias Anticeil.Core.Time
  alias Anticeil.Features.Billing.Plans
  alias Anticeil.Features.Community.Automod
  alias Anticeil.Features.Community.Crosspost
  alias Anticeil.Features.Community.Engine.Bootstrap
  alias Anticeil.Features.Community.Engine.Channels
  alias Anticeil.Features.Community.Engine.KvParity
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Moderation.Messages, as: ModerationMessages
  alias Anticeil.Features.Media.Retention.Attachments
  alias Anticeil.Features.Users.Permissions.FriendsKv
  alias Anticeil.Features.Users.Permissions.Policy
  alias Anticeil.Features.Community.Engine.MessageCreate.Notify
  import Anticeil.Features.Community.Engine.MessageCreate.Support

  def create_message(caller_id, channel_id, body, principal \\ %{}) do
    Bootstrap.ensure_tables()

    case ModerationMessages.verify_channel_access(caller_id, channel_id) do
      %{ok: false} = access ->
        {:error, access[:status] || 403, %{error: access[:error], message: access[:message]}}

      access ->
        case slowmode_block(caller_id, channel_id, access) do
          nil ->
            case replay_idempotent(caller_id, channel_id, body) do
              {:ok, message} ->
                {:ok, message}

              :miss ->
                result = do_create(caller_id, channel_id, body, principal)
                remember_idempotent(caller_id, channel_id, body, result)
                result
            end

          error ->
            error
        end
    end
  end

  @idempotency_ttl_ms 10 * 60 * 1000

  defp replay_idempotent(caller_id, channel_id, body) do
    case client_message_id(body) do
      "" ->
        :miss

      client_id ->
        case Anticeil.Core.Kv.get(idempotency_key(caller_id, channel_id, client_id), nil) do
          %{"message" => message, "storedAt" => stored_at}
          when is_map(message) and is_number(stored_at) ->
            if System.system_time(:millisecond) - stored_at <= @idempotency_ttl_ms do
              {:ok, message}
            else
              :miss
            end

          _ ->
            :miss
        end
    end
  end

  defp remember_idempotent(caller_id, channel_id, body, {:ok, message}) when is_map(message) do
    case client_message_id(body) do
      "" ->
        :ok

      client_id ->
        Anticeil.Core.Kv.set(idempotency_key(caller_id, channel_id, client_id), %{
          "message" => message,
          "storedAt" => System.system_time(:millisecond)
        })
    end
  end

  defp remember_idempotent(_caller_id, _channel_id, _body, _result), do: :ok

  defp client_message_id(body) when is_map(body) do
    value = body["clientMessageId"] || body["client_message_id"]

    if is_binary(value) do
      value |> String.trim() |> String.slice(0, 80)
    else
      ""
    end
  end

  defp client_message_id(_body), do: ""

  defp idempotency_key(caller_id, channel_id, client_id) do
    "message_idem_#{caller_id}_#{channel_id}_#{client_id}"
  end

  defp slowmode_block(caller_id, channel_id, access) do
    channel = if is_map(access[:channel]), do: access[:channel], else: %{}
    slowmode = slowmode_seconds(channel["slowmode"])
    hub_id = access[:hubId]

    cond do
      slowmode <= 0 ->
        nil

      caller_id in [nil, "", "default-user"] ->
        nil

      moderator?(hub_id, caller_id) ->
        nil

      true ->
        case last_message_age_ms(caller_id, channel_id) do
          nil ->
            nil

          age_ms ->
            remaining_ms = slowmode * 1000 - age_ms

            if remaining_ms > 0 do
              {:error, 429,
               %{
                 error: "SLOWMODE_ACTIVE",
                 message: "Slowmode aktif. Tunggu #{ceil(remaining_ms / 1000)} detik lagi."
               }}
            end
        end
    end
  end

  defp last_message_age_ms(caller_id, channel_id) do
    case Db.query(
           """
           SELECT (EXTRACT(EPOCH FROM (NOW() - created_at)) * 1000)::bigint AS age_ms
           FROM anticeil_community_messages
           WHERE channel_id = $1 AND sender_id = $2
           ORDER BY created_at DESC
           LIMIT 1
           """,
           [channel_id, caller_id]
         ) do
      {:ok, [%{"age_ms" => age_ms} | _]} when is_integer(age_ms) -> age_ms
      _ -> nil
    end
  end

  defp moderator?(nil, _user_id), do: false

  defp moderator?(hub_id, user_id) do
    match?(
      {:ok, [_ | _]},
      Db.query(
        """
        SELECT 1 FROM anticeil_community_hubs WHERE id = $1 AND owner_id = $2
        UNION
        SELECT 1 FROM anticeil_community_members
        WHERE hub_id = $1 AND user_id = $2 AND lower(role) IN ('owner', 'admin', 'moderator')
        LIMIT 1
        """,
        [hub_id, user_id]
      )
    )
  end

  defp slowmode_seconds(value) when is_integer(value), do: value

  defp slowmode_seconds(value) do
    case Integer.parse(to_string(value || "")) do
      {seconds, _} when seconds > 0 -> seconds
      _ -> 0
    end
  end

  defp do_create(caller_id, channel_id, body, principal) do
    content = body["content"]
    incoming_attachments = if is_list(body["attachments"]), do: body["attachments"], else: []

    cond do
      content in [nil, ""] and incoming_attachments == [] ->
        {:error, 400, %{message: "Content or attachment is required"}}

      is_binary(content) and
          String.length(content) >
            Plans.get_max_message_chars_for_plan(Plans.get_effective_user_plan(caller_id)) ->
        max_chars = Plans.get_max_message_chars_for_plan(Plans.get_effective_user_plan(caller_id))
        {:error, 400, %{message: "Pesan terlalu panjang. Maksimal #{max_chars} karakter."}}

      Anticeil.Features.Community.Runtime.AutomodState.check_message_rate(
        caller_id,
        System.system_time(:millisecond)
      ) == :limited ->
        {:error, 429, %{message: "Terlalu cepat mengirim pesan. Harap tunggu beberapa detik."}}

      true ->
        proceed(caller_id, channel_id, body, principal, content, incoming_attachments)
    end
  end

  defp proceed(caller_id, channel_id, body, principal, content, incoming_attachments) do
    dm_channel? = String.starts_with?(channel_id, "dm-") or String.starts_with?(channel_id, "dm_")

    dm_policy =
      if dm_channel? do
        peer_id =
          body["recipientId"] || body["dmUserId"] ||
            FriendsKv.extract_dm_peer_id(channel_id, caller_id)

        if peer_id not in [nil, ""] and caller_id != peer_id do
          Policy.Gates.evaluate_direct_message_policy(%{
            channelId: channel_id,
            senderId: caller_id,
            peerId: peer_id,
            content: content || "",
            attachments: incoming_attachments,
            isGameInvite: body["isGameInvite"] == true,
            isAgeRestrictedCommand: body["isAgeRestrictedCommand"] == true,
            isExplicitSpam: body["isSpam"] == true
          })
        end
      end

    cond do
      is_map(dm_policy) and dm_policy.action == "reject" ->
        {:error, dm_policy[:status] || 403,
         %{
           error: dm_policy[:error] || "DM_REJECTED",
           message: dm_policy[:message] || "Pesan langsung ditolak oleh pengaturan penerima."
         }}

      is_map(dm_policy) and dm_policy.action == "queue_request" ->
        queue_message_request(caller_id, channel_id, body, principal, dm_policy)

      true ->
        create_and_persist(
          caller_id,
          channel_id,
          body,
          principal,
          content,
          incoming_attachments,
          dm_policy
        )
    end
  end

  defp queue_message_request(caller_id, channel_id, body, principal, dm_policy) do
    peer_id =
      body["recipientId"] || body["dmUserId"] ||
        FriendsKv.extract_dm_peer_id(channel_id, caller_id)

    req_id = "req_#{System.system_time(:millisecond)}_#{random_suffix()}"
    sender_name = body["senderName"] || principal["name"] || "Pengguna Anticeil"

    sender_username =
      body["senderUsername"] || principal["username"] ||
        (body["senderEmail"] && body["senderEmail"] |> String.split("@") |> List.first()) ||
        "pengguna"

    sender_avatar = body["senderAvatar"] || principal["imageUrl"] || nil

    preview =
      body["content"] ||
        (is_list(body["attachments"]) and body["attachments"] != [] and
           "[Lampiran: #{hd(body["attachments"])["name"] || ""}]") || ""

    is_spam = dm_policy[:isSpam] == true
    mutual = to_int(dm_policy[:mutualServers])

    db_saved =
      match?(
        {:ok, _},
        Db.query(
          """
          INSERT INTO anticeil_message_requests (id, receiver_id, sender_id, sender_name, sender_username, sender_avatar, initial_message, is_spam, mutual_servers, created_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
          """,
          [
            req_id,
            peer_id,
            caller_id,
            sender_name,
            sender_username,
            sender_avatar,
            preview,
            is_spam,
            mutual
          ]
        )
      )

    if not db_saved do
      existing = FriendsKv.kv_get_message_requests()

      FriendsKv.kv_save_message_requests([
        %{
          "id" => req_id,
          "receiverId" => peer_id,
          "senderId" => caller_id,
          "senderName" => sender_name,
          "senderUsername" => sender_username,
          "senderAvatar" => sender_avatar,
          "initialMessage" => preview,
          "isSpam" => is_spam,
          "mutualServers" => mutual,
          "channelId" => channel_id,
          "createdAt" => Time.now_iso()
        }
        | existing
      ])
    end

    Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MESSAGE_REQUEST_CREATED", %{
      "id" => req_id,
      "receiverId" => peer_id,
      "senderId" => caller_id,
      "senderName" => sender_name,
      "isSpam" => is_spam
    })

    {:queued,
     %{
       "queuedAsMessageRequest" => true,
       "requestId" => req_id,
       "isSpam" => is_spam,
       "message" =>
         if(is_spam,
           do:
             "Pesan diarahkan ke folder Spam penerima berdasarkan pengaturan Filter Spam mereka.",
           else: "Pesan dikirim sebagai Permintaan Pesan menunggu persetujuan penerima."
         )
     }}
  end

  defp create_and_persist(
         caller_id,
         channel_id,
         body,
         _principal,
         content,
         incoming_attachments,
         dm_policy
       ) do
    safety_ctx =
      Anticeil.Features.Community.Moderation.Safety.load_colony_safety_context(
        nil,
        channel_id
      )

    resolved_hub_id = safety_ctx.hubId

    safety_block =
      if resolved_hub_id not in [nil, "", "anticeil"] and caller_id != "system" do
        role = verified_sender_role(resolved_hub_id, caller_id, safety_ctx, body["senderRole"])

        case Automod.evaluate_colony_safety_content(resolved_hub_id, %{
               hubId: resolved_hub_id,
               channelId: channel_id,
               senderId: caller_id,
               senderName: body["senderName"] || "Pengguna Anticeil",
               senderRole: role,
               content: content || "",
               attachments: incoming_attachments
             }) do
          %{allowed: false} = block -> block
          _ -> nil
        end
      end

    if safety_block do
      {:error, safety_block.status,
       %{
         error: safety_block.error,
         rule: safety_block[:rule],
         matchedKeyword: safety_block[:matchedKeyword],
         message: safety_block.message
       }}
    else
      persist_message(
        caller_id,
        channel_id,
        body,
        content,
        incoming_attachments,
        dm_policy,
        resolved_hub_id
      )
    end
  end

  defp persist_message(
         caller_id,
         channel_id,
         body,
         content,
         incoming_attachments,
         dm_policy,
         resolved_hub_id
       ) do
    id = "msg-#{System.system_time(:millisecond)}-#{random_suffix()}"

    classified =
      Policy.Content.classify_message_sensitivity(
        content,
        incoming_attachments,
        body["sensitivity"],
        %{scanSafeDm: is_map(dm_policy) and dm_policy[:shouldScanSafeDm] == true}
      )

    message =
      %{
        "id" => id,
        "channelId" => channel_id,
        "senderId" => caller_id || body["senderId"] || "anon-user",
        "senderName" => body["senderName"] || "Pengguna Anticeil",
        "senderEmail" => body["senderEmail"] || "user@anticeil.com",
        "senderAvatar" => body["senderAvatar"] || nil,
        "senderRole" => body["senderRole"] || "member",
        "content" => content || "",
        "createdAt" => Time.now_iso(),
        "attachments" => classified.annotatedAttachments,
        "reactions" => %{},
        "superReactions" => %{},
        "replyTo" => body["replyTo"] || nil
      }
      |> then(fn map ->
        if classified.sensitivity,
          do: Map.put(map, "sensitivity", classified.sensitivity),
          else: map
      end)
      |> then(fn map ->
        if classified.dmSafetyFlag,
          do: Map.put(map, "dmSafetyFlag", classified.dmSafetyFlag),
          else: map
      end)

    enriched_attachments =
      Attachments.register_message_media_attachments(%{
        channelId: channel_id,
        hubId: resolved_hub_id,
        messageId: id,
        senderId: message["senderId"],
        attachments: message["attachments"]
      })

    message = Map.put(message, "attachments", enriched_attachments)

    insert_message_row(message)

    State.update(:memory_messages, fn existing ->
      existing = if is_map(existing), do: existing, else: %{}
      Map.update(existing, channel_id, [message], &(&1 ++ [message]))
    end)

    KvParity.persist_core_store_kv("messages", State.get(:memory_messages))

    meta = Channels.resolve_channel_meta(channel_id) || %{}
    channel_name = meta[:channelName] || "general"
    hub_name = meta[:hubName]
    hub_id = meta[:hubId]

    Notify.dispatch_message_notifications(message, channel_id, hub_id, hub_name, channel_name)
    Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_CHAT_MESSAGE", message)

    Crosspost.deliver_followed_channel_crossposts(%{
      sourceChannelId: channel_id,
      sourceMessage: message
    })

    {:ok, message}
  end

  defp insert_message_row(message) do
    Db.query(
      """
      INSERT INTO anticeil_community_messages
        (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, super_reactions, created_at, reply_to)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      """,
      [
        message["id"],
        message["channelId"],
        message["senderId"],
        message["senderName"],
        message["senderEmail"],
        message["senderAvatar"],
        message["senderRole"],
        message["content"],
        Jason.encode!(message["attachments"]),
        Jason.encode!(message["reactions"]),
        Jason.encode!(message["superReactions"]),
        Time.parse_ms(message["createdAt"]) |> DateTime.from_unix!(:millisecond),
        if(message["replyTo"], do: Jason.encode!(message["replyTo"]), else: nil)
      ]
    )
  end
end
