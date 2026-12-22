defmodule Anticeil.Features.Community.Engine.FriendRequests do
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Community.Engine.{Bootstrap, Users}
  alias Anticeil.Features.Users.Permissions.{FriendsKv, Policy}

  def send_friend_request(caller_id, body) do
    Bootstrap.ensure_tables()
    target_username = body["targetUsername"]
    target_user_id = body["targetUserId"]

    if target_username in [nil, ""] and target_user_id in [nil, ""] do
      {:error, 400, %{message: "Target username atau user ID wajib diisi"}}
    else
      id = "freq_#{System.system_time(:millisecond)}_#{random_suffix()}"
      sender = Users.get_profile(caller_id)

      receiver =
        cond do
          target_user_id not in [nil, ""] -> Users.get_profile(target_user_id)
          target_username not in [nil, ""] -> find_receiver(target_username)
          true -> nil
        end

      sender_name = sender["name"] || body["senderName"] || "Pengguna Anticeil"
      sender_username = sender["username"] || body["senderUsername"] || "user"
      sender_avatar = sender["avatar"] || body["senderAvatar"] || nil
      resolved_receiver_id = (receiver && receiver["id"]) || target_user_id || target_username
      resolved_receiver_name = (receiver && receiver["name"]) || target_username || "Teman"

      if resolved_receiver_id == caller_id do
        {:error, 400, %{message: "Tidak bisa menambahkan diri sendiri sebagai teman"}}
      else
        raw_note =
          if is_binary(body["note"]),
            do: body["note"] |> String.trim() |> String.slice(0, 300),
            else: ""

        policy =
          Policy.Gates.evaluate_friend_request_permission(caller_id, resolved_receiver_id)

        if not policy.allowed do
          {:error, policy[:status] || 403,
           %{
             error: policy[:error] || "FRIEND_REQUEST_RESTRICTED",
             message:
               policy[:message] ||
                 "Pengguna ini tidak menerima permintaan pertemanan sesuai pengaturan privasi mereka."
           }}
        else
          send_request_db_or_kv(
            caller_id,
            id,
            resolved_receiver_id,
            resolved_receiver_name,
            receiver,
            target_username,
            sender_name,
            sender_username,
            sender_avatar,
            sender,
            raw_note
          )
        end
      end
    end
  end

  defp find_receiver(target) do
    case Anticeil.Features.Community.Engine.Social.find_db_user(target) do
      nil -> nil
      user -> Map.put(user, "id", user["id"])
    end
  end

  defp send_request_db_or_kv(
         caller_id,
         id,
         receiver_id,
         receiver_name,
         receiver,
         target_username,
         sender_name,
         sender_username,
         sender_avatar,
         sender,
         raw_note
       ) do
    sender_ids = Users.resolve_equivalent_user_ids(caller_id)
    receiver_ids = Users.resolve_equivalent_user_ids(receiver_id)

    blocked =
      match?(
        {:ok, [_ | _]},
        Db.query(
          "SELECT 1 FROM anticeil_blocked_users WHERE (user_id = ANY($1) AND blocked_user_id = ANY($2)) OR (user_id = ANY($2) AND blocked_user_id = ANY($1))",
          [sender_ids, receiver_ids]
        )
      )

    already_friends =
      match?(
        {:ok, [_ | _]},
        Db.query(
          "SELECT 1 FROM anticeil_friends WHERE (user_id = ANY($1) AND friend_id = ANY($2)) OR (user_id = ANY($2) AND friend_id = ANY($1))",
          [sender_ids, receiver_ids]
        )
      )

    existing_requests =
      case Db.query(
             "SELECT id, sender_id, receiver_id FROM anticeil_friend_requests WHERE (sender_id = ANY($1) AND receiver_id = ANY($2)) OR (sender_id = ANY($2) AND receiver_id = ANY($1))",
             [sender_ids, receiver_ids]
           ) do
        {:ok, rows} -> rows
        _ -> []
      end

    cond do
      blocked ->
        {:error, 403,
         %{
           message:
             "Tidak dapat mengirim permintaan pertemanan karena salah satu pengguna memblokir"
         }}

      already_friends ->
        {:ok,
         %{
           success: true,
           alreadyFriends: true,
           friendId: receiver_id,
           message: "Kamu sudah berteman dengan #{receiver_name}"
         }}

      existing_requests != [] ->
        reverse =
          Enum.find(existing_requests, fn r ->
            r["sender_id"] in receiver_ids and r["receiver_id"] in sender_ids
          end)

        if reverse do
          auto_accept_friends(
            caller_id,
            receiver_id,
            receiver,
            target_username,
            sender,
            sender_name,
            sender_username,
            sender_avatar
          )

          {:ok,
           %{
             success: true,
             autoAccepted: true,
             friendId: receiver_id,
             message: "Sekarang berteman dengan #{receiver_name}"
           }}
        else
          existing = Enum.find(existing_requests, fn r -> r["sender_id"] in sender_ids end)

          {:ok,
           %{
             success: true,
             id: existing && existing["id"],
             alreadySent: true,
             message: "Permintaan pertemanan sudah dikirim sebelumnya ke #{receiver_name}"
           }}
        end

      true ->
        Db.query(
          """
          INSERT INTO anticeil_friend_requests (id, sender_id, sender_name, sender_username, sender_avatar, receiver_id, receiver_name, note, status)
          SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9
          WHERE NOT EXISTS (
            SELECT 1 FROM anticeil_friend_requests
            WHERE status = 'pending' AND sender_id = ANY($10) AND receiver_id = ANY($11)
          )
          """,
          [
            id,
            caller_id,
            sender_name,
            sender_username,
            sender_avatar,
            receiver_id,
            receiver_name,
            if(raw_note == "", do: nil, else: raw_note),
            "pending",
            sender_ids,
            receiver_ids
          ]
        )

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_FRIEND_REQUEST_SENT", %{
          "senderId" => caller_id,
          "receiverId" => receiver_id,
          "senderIds" => sender_ids,
          "receiverIds" => receiver_ids
        })

        {:ok,
         %{success: true, id: id, message: "Permintaan pertemanan dikirim ke #{receiver_name}"}}
    end
  end

  defp auto_accept_friends(
         caller_id,
         receiver_id,
         receiver,
         target_username,
         sender,
         sender_name,
         sender_username,
         sender_avatar
       ) do
    now = System.system_time(:millisecond)

    Db.query(
      "INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, friend_username, friend_avatar, friend_email, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (user_id, friend_id) DO UPDATE SET friend_name = $4, friend_username = $5, friend_avatar = $6",
      [
        "friend_#{now}_1",
        caller_id,
        receiver_id,
        (receiver && receiver["name"]) || "Teman",
        (receiver && receiver["username"]) || target_username || "user",
        (receiver && receiver["avatar"]) || nil,
        (receiver && receiver["email"]) || nil,
        "accepted"
      ]
    )

    Db.query(
      "INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, friend_username, friend_avatar, friend_email, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (user_id, friend_id) DO UPDATE SET friend_name = $4, friend_username = $5, friend_avatar = $6",
      [
        "friend_#{now}_2",
        receiver_id,
        caller_id,
        sender_name,
        sender_username,
        sender_avatar,
        (sender && sender["email"]) || nil,
        "accepted"
      ]
    )

    Db.query(
      "DELETE FROM anticeil_friend_requests WHERE (sender_id = ANY($1) AND receiver_id = ANY($2)) OR (sender_id = ANY($2) AND receiver_id = ANY($1))",
      [
        Users.resolve_equivalent_user_ids(caller_id),
        Users.resolve_equivalent_user_ids(receiver_id)
      ]
    )

    Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_FRIEND_REQUEST_ACCEPTED", %{
      "userId" => caller_id,
      "friendId" => receiver_id
    })
  end

  def accept_friend_request(caller_id, request_id) do
    Bootstrap.ensure_tables()

    case Db.query("SELECT * FROM anticeil_friend_requests WHERE id = $1", [request_id]) do
      {:ok, [fr | _]} ->
        my_ids = Users.resolve_equivalent_user_ids(caller_id)

        if fr["receiver_id"] not in my_ids do
          {:error, 403, %{message: "Hanya penerima permintaan yang dapat menyetujuinya."}}
        else
          other_user_id =
            if fr["sender_id"] in my_ids, do: fr["receiver_id"], else: fr["sender_id"]

          other_ids = Users.resolve_equivalent_user_ids(other_user_id)
          me = Users.get_profile(caller_id)
          other = Users.get_profile(other_user_id)
          now = System.system_time(:millisecond)

          Db.query(
            "INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, friend_username, friend_avatar, friend_email, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (user_id, friend_id) DO UPDATE SET friend_name = $4, friend_username = $5, friend_avatar = $6",
            [
              "friend_#{now}_1",
              caller_id,
              other_user_id,
              other["name"] || fr["sender_name"] || "Teman",
              other["username"] || fr["sender_username"] || "user",
              other["avatar"] || fr["sender_avatar"],
              other["email"],
              "accepted"
            ]
          )

          Db.query(
            "INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, friend_username, friend_avatar, friend_email, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (user_id, friend_id) DO UPDATE SET friend_name = $4, friend_username = $5, friend_avatar = $6",
            [
              "friend_#{now}_2",
              other_user_id,
              caller_id,
              me["name"] || "Pengguna",
              me["username"] || "user",
              me["avatar"],
              me["email"],
              "accepted"
            ]
          )

          if fr["note"] not in [nil, ""] do
            deliver_note_to_dm_channel(
              %{
                "id" => fr["sender_id"],
                "name" => fr["sender_name"],
                "avatar" => fr["sender_avatar"],
                "email" => other["email"]
              },
              fr["receiver_id"],
              fr["note"]
            )
          end

          Db.query(
            "DELETE FROM anticeil_friend_requests WHERE id = $1 OR (sender_id = ANY($2) AND receiver_id = ANY($3)) OR (sender_id = ANY($3) AND receiver_id = ANY($2))",
            [request_id, my_ids, other_ids]
          )

          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_FRIEND_REQUEST_ACCEPTED", %{
            "userId" => caller_id,
            "friendId" => other_user_id,
            "userIds" => my_ids,
            "friendIds" => other_ids
          })

          {:ok, %{success: true, friendId: other_user_id}}
        end

      _ ->
        accept_from_kv(caller_id, request_id)
    end
  end

  defp accept_from_kv(caller_id, request_id) do
    kv_reqs = Anticeil.Core.Kv.get("community_friend_requests_v1", [])
    kv_reqs = if is_list(kv_reqs), do: kv_reqs, else: []
    found = Enum.find(kv_reqs, &(is_map(&1) and &1["id"] == request_id))

    if found do
      FriendsKv.kv_add_friend_pair(
        %{
          "id" => found["senderId"],
          "name" => found["senderName"],
          "username" => found["senderUsername"],
          "avatar" => found["senderAvatar"]
        },
        %{
          "id" => found["receiverId"],
          "name" => found["receiverName"],
          "username" => found["receiverUsername"],
          "avatar" => found["receiverAvatar"]
        }
      )

      if found["note"] not in [nil, ""] do
        deliver_note_to_dm_channel(
          %{
            "id" => found["senderId"],
            "name" => found["senderName"],
            "avatar" => found["senderAvatar"]
          },
          found["receiverId"],
          found["note"]
        )
      end

      FriendsKv.kv_save_friend_requests(Enum.reject(kv_reqs, &(&1["id"] == request_id)))

      friend_id =
        if found["senderId"] == caller_id, do: found["receiverId"], else: found["senderId"]

      {:ok, %{success: true, friendId: friend_id}}
    else
      {:ok, %{success: true, id: request_id}}
    end
  end

  def deliver_note_to_dm_channel(sender_info, receiver_id, note_text) do
    if note_text in [nil, ""] or String.trim(to_string(note_text)) == "" do
      :ok
    else
      sender_id = sender_info["id"]
      sorted_ids = Enum.sort([to_string(receiver_id), to_string(sender_id)])
      canonical_dm_id = "dm-#{Enum.at(sorted_ids, 0)}-#{Enum.at(sorted_ids, 1)}"
      msg_id = "msg-fr-#{System.system_time(:millisecond)}-#{random_suffix()}"
      created_at = Time.now_iso()

      note_msg = %{
        "id" => msg_id,
        "channelId" => canonical_dm_id,
        "senderId" => sender_id,
        "senderName" => sender_info["name"] || "Pengguna Anticeil",
        "senderEmail" => sender_info["email"] || "user@anticeil.com",
        "senderAvatar" => sender_info["avatar"] || nil,
        "senderRole" => "member",
        "content" => String.trim(to_string(note_text)),
        "createdAt" => created_at,
        "attachments" => [],
        "reactions" => %{},
        "replyTo" => nil
      }

      FriendsKv.kv_mark_dm_accepted(canonical_dm_id)

      Db.query(
        "INSERT INTO anticeil_community_channels (id, name, category, hub_id, is_direct_message, dm_user_id) VALUES ($1, $2, 'DIRECT MESSAGES', 'anticeil', true, $3) ON CONFLICT (id) DO NOTHING",
        [canonical_dm_id, note_msg["senderName"], sender_id]
      )

      Db.query(
        "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, reply_to) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)",
        [
          msg_id,
          canonical_dm_id,
          note_msg["senderId"],
          note_msg["senderName"],
          note_msg["senderEmail"],
          note_msg["senderAvatar"],
          "member",
          note_msg["content"],
          "[]",
          "{}",
          Time.parse_ms(created_at) |> DateTime.from_unix!(:millisecond),
          nil
        ]
      )

      Anticeil.Features.Community.Runtime.State.update(:memory_messages, fn existing ->
        existing = if is_map(existing), do: existing, else: %{}
        Map.update(existing, canonical_dm_id, [note_msg], &(&1 ++ [note_msg]))
      end)

      Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_CHAT_MESSAGE", note_msg)
      :ok
    end
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
