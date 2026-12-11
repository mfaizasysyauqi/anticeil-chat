defmodule AnticeilChatApi.Features.Community.Engine.MessageCreate do
  alias AnticeilChatApi.Core.{Db, Time}
  alias AnticeilChatApi.Features.Billing.Plans
  alias AnticeilChatApi.Features.Community.{Automod, Crosspost}
  alias AnticeilChatApi.Features.Community.Engine.{Bootstrap, Channels, KvParity, State, Users}
  alias AnticeilChatApi.Features.Community.Moderation.Messages, as: ModerationMessages
  alias AnticeilChatApi.Features.Community.Notifications.Dispatch
  alias AnticeilChatApi.Features.Media.Retention.Attachments
  alias AnticeilChatApi.Features.Users.Permissions.{FriendsKv, Policy}
  alias AnticeilChatApi.Realtime

  def create_message(caller_id, channel_id, body, principal \\ %{}) do
    Bootstrap.ensure_tables()

    case ModerationMessages.verify_channel_access(caller_id, channel_id) do
      %{ok: false} = access ->
        {:error, access[:status] || 403, %{error: access[:error], message: access[:message]}}

      _ ->
        do_create(caller_id, channel_id, body, principal)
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

      AnticeilChatApi.Features.Community.Automod.State.check_message_rate(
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

    Realtime.emit_global("COMMUNITY_MESSAGE_REQUEST_CREATED", %{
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
      AnticeilChatApi.Features.Community.Moderation.Safety.load_colony_safety_context(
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

  defp verified_sender_role(hub_id, caller_id, safety_ctx, body_role) do
    hub_row = safety_ctx.hubRow
    owner_id = hub_row && (hub_row["owner_id"] || hub_row["ownerId"])

    cond do
      owner_id && to_string(owner_id) == to_string(caller_id) ->
        "owner"

      body_role in ["bot", "system"] ->
        body_role

      true ->
        case Db.query(
               "SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
               [
                 hub_id,
                 caller_id
               ]
             ) do
          {:ok, [row | _]} -> to_string(row["role"] || "member")
          _ -> "member"
        end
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
    Realtime.emit_global("COMMUNITY_CHAT_MESSAGE", message)

    meta = Channels.resolve_channel_meta(channel_id) || %{}
    channel_name = meta[:channelName] || "general"
    hub_name = meta[:hubName]
    hub_id = meta[:hubId]

    dispatch_message_notifications(message, channel_id, hub_id, hub_name, channel_name)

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

  defp dispatch_message_notifications(message, channel_id, hub_id, hub_name, channel_name) do
    reply_to = message["replyTo"]

    if is_map(reply_to) and reply_to["senderId"] not in [nil, "", message["senderId"]] do
      Dispatch.dispatch_user_notifications(%{
        recipientIds: [reply_to["senderId"]],
        actorId: message["senderId"],
        actorName: message["senderName"],
        actorAvatar: message["senderAvatar"],
        type: "reply",
        title: "Balasan di ##{channel_name}",
        summary:
          "#{message["senderName"]} membalas: \"#{String.slice(message["content"] || "[Lampiran]", 0, 80)}\"",
        channelId: channel_id,
        channelName: channel_name,
        colonyId: if(hub_id in [nil, "anticeil"], do: nil, else: hub_id),
        hubName: hub_name,
        messageId: message["id"],
        isMention: false
      })
    end

    is_dm =
      String.starts_with?(channel_id, "dm-") or String.starts_with?(channel_id, "dm_") or
        String.starts_with?(channel_id, "gdm-")

    if not is_dm and hub_id not in [nil, "", "anticeil"] and message["senderId"] != "system" do
      member_ids =
        case Db.query(
               "SELECT user_id FROM anticeil_community_members WHERE hub_id = $1 LIMIT 200",
               [hub_id]
             ) do
          {:ok, rows} -> Enum.map(rows, &to_string(&1["user_id"]))
          _ -> []
        end

      memory_members =
        case State.get(:memory_hub_members) do
          %{} = map -> map |> Map.get(hub_id, %{}) |> Map.keys()
          _ -> []
        end

      member_list =
        (member_ids ++ memory_members)
        |> Enum.reject(&(&1 in ["", "default-user", message["senderId"]]))
        |> Enum.uniq()

      lower_text = String.downcase(message["content"] || "")

      is_everyone =
        String.contains?(lower_text, "@everyone") or String.contains?(lower_text, "@here")

      mention_tokens =
        Regex.scan(~r/@([a-z0-9_.-]{2,32})/, lower_text) |> Enum.map(fn [_, token] -> token end)

      {mentions, others} =
        Enum.split_with(member_list, fn uid ->
          if is_everyone do
            true
          else
            if mention_tokens == [] do
              false
            else
              profile = Users.get_profile(uid)
              username = String.downcase(to_string(profile["username"] || ""))

              email_prefix =
                profile["email"] &&
                  profile["email"] |> String.split("@") |> List.first() |> String.downcase()

              display =
                String.downcase(to_string(profile["name"] || "")) |> String.replace(~r/\s+/, "")

              (username != "" and username in mention_tokens) or
                (email_prefix not in [nil, ""] and email_prefix in mention_tokens) or
                (display != "" and display in mention_tokens)
            end
          end
        end)

      if mentions != [] do
        Dispatch.dispatch_user_notifications(%{
          recipientIds: mentions,
          actorId: message["senderId"],
          actorName: message["senderName"],
          actorAvatar: message["senderAvatar"],
          type: "mention",
          title: "Sebutan di ##{channel_name} (#{hub_name})",
          summary:
            "#{message["senderName"]}: \"#{String.slice(message["content"] || "[Lampiran]", 0, 90)}\"",
          channelId: channel_id,
          channelName: channel_name,
          colonyId: hub_id,
          hubName: hub_name,
          messageId: message["id"],
          isMention: true,
          isEveryone: is_everyone
        })
      end

      if others != [] do
        Dispatch.dispatch_user_notifications(%{
          recipientIds: others,
          actorId: message["senderId"],
          actorName: message["senderName"],
          actorAvatar: message["senderAvatar"],
          type: "message",
          title: "Pesan baru di ##{channel_name} (#{hub_name})",
          summary:
            "#{message["senderName"]}: \"#{String.slice(message["content"] || "[Lampiran]", 0, 90)}\"",
          channelId: channel_id,
          channelName: channel_name,
          colonyId: hub_id,
          hubName: hub_name,
          messageId: message["id"],
          isMention: false
        })
      end
    end
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(2) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)
  defp to_int(_), do: 0
end

