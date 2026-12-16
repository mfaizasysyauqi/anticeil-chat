defmodule Anticeil.Features.Community.Engine.MessageRequests do
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Community.Engine.{Bootstrap, FriendRequests, Users}
  alias Anticeil.Features.Users.Permissions.{FriendsKv, Policy}

  def get_message_requests(caller_id) do
    Bootstrap.ensure_tables()

    case Db.query(
           "SELECT * FROM anticeil_message_requests WHERE receiver_id = $1 ORDER BY created_at DESC",
           [
             caller_id
           ]
         ) do
      {:ok, rows} ->
        {:ok,
         Enum.map(rows, fn r ->
           %{
             "id" => r["id"],
             "userId" => r["sender_id"],
             "name" => r["sender_name"],
             "username" => r["sender_username"],
             "avatar" => r["sender_avatar"],
             "initialMessage" => r["initial_message"],
             "isSpam" => r["is_spam"],
             "mutualServers" => r["mutual_servers"],
             "date" => format_en_date(r["created_at"])
           }
         end)}

      _ ->
        kv_reqs =
          FriendsKv.kv_get_message_requests()
          |> Enum.filter(&(is_map(&1) and &1["receiverId"] == caller_id))

        {:ok,
         Enum.map(kv_reqs, fn r ->
           %{
             "id" => r["id"],
             "userId" => r["senderId"],
             "name" => r["senderName"],
             "username" => r["senderUsername"],
             "avatar" => r["senderAvatar"],
             "initialMessage" => r["initialMessage"],
             "isSpam" => r["isSpam"] == true,
             "mutualServers" => to_int(r["mutualServers"]),
             "date" => format_en_date(r["createdAt"])
           }
         end)}
    end
  end

  def create_message_request(caller_id, body) do
    Bootstrap.ensure_tables()
    receiver_id = body["receiverId"]

    if receiver_id in [nil, ""] do
      {:error, 400, %{message: "receiverId is required"}}
    else
      policy =
        Policy.Gates.enforce_message_request_create_policy(%{
          senderId: caller_id,
          receiverId: receiver_id,
          initialMessage: body["initialMessage"] || "",
          explicitSpam: body["isSpam"] == true,
          mutualServers: to_int(body["mutualServers"])
        })

      if not policy.allowed do
        {:error, policy[:status] || 403,
         %{
           error: policy[:error] || "MESSAGE_REQUESTS_DISABLED",
           message: policy[:message] || "Permintaan pesan tidak diterima oleh pengguna ini."
         }}
      else
        id = "req_#{System.system_time(:millisecond)}_#{random_suffix()}"
        profile = Users.get_profile(caller_id)
        sender_name = body["senderName"] || profile["name"] || "Pengguna Anticeil"
        sender_username = body["senderUsername"] || profile["username"] || "pengguna"
        sender_avatar = body["senderAvatar"] || profile["avatar"] || nil
        is_spam = policy[:isSpam] == true
        mutual = to_int(policy[:mutualServers])

        db_saved =
          match?(
            {:ok, _},
            Db.query(
              """
              INSERT INTO anticeil_message_requests (id, receiver_id, sender_id, sender_name, sender_username, sender_avatar, initial_message, is_spam, mutual_servers, created_at)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
              """,
              [
                id,
                receiver_id,
                caller_id,
                sender_name,
                sender_username,
                sender_avatar,
                body["initialMessage"] || "",
                is_spam,
                mutual
              ]
            )
          )

        if not db_saved do
          existing = FriendsKv.kv_get_message_requests()

          FriendsKv.kv_save_message_requests([
            %{
              "id" => id,
              "receiverId" => receiver_id,
              "senderId" => caller_id,
              "senderName" => sender_name,
              "senderUsername" => sender_username,
              "senderAvatar" => sender_avatar,
              "initialMessage" => body["initialMessage"] || "",
              "isSpam" => is_spam,
              "mutualServers" => mutual,
              "createdAt" => Time.now_iso()
            }
            | existing
          ])
        end

        {:ok, %{success: true, id: id, isSpam: is_spam}}
      end
    end
  end

  def accept_message_request(caller_id, request_id) do
    with :ok <- authorize_request_owner(caller_id, request_id) do
      do_accept_message_request(caller_id, request_id)
    end
  end

  defp do_accept_message_request(caller_id, request_id) do
    Bootstrap.ensure_tables()

    case Db.query("SELECT * FROM anticeil_message_requests WHERE id = $1", [request_id]) do
      {:ok, [r | _]} ->
        sorted_ids = Enum.sort([to_string(r["receiver_id"]), to_string(r["sender_id"])])
        channel_id = "dm-#{Enum.at(sorted_ids, 0)}-#{Enum.at(sorted_ids, 1)}"

        FriendRequests.deliver_note_to_dm_channel(
          %{"id" => r["sender_id"], "name" => r["sender_name"], "avatar" => r["sender_avatar"]},
          r["receiver_id"],
          r["initial_message"] || ""
        )

        FriendsKv.kv_mark_dm_accepted(channel_id)

        Db.query(
          """
          INSERT INTO anticeil_community_channels (id, name, category, hub_id, is_direct_message, dm_user_id)
          VALUES ($1, $2, 'DIRECT MESSAGES', 'anticeil', true, $3)
          ON CONFLICT (id) DO NOTHING
          """,
          [channel_id, r["sender_name"], r["sender_id"]]
        )

        Db.query("DELETE FROM anticeil_message_requests WHERE id = $1", [request_id])

        {:ok,
         %{
           success: true,
           id: request_id,
           channel: %{
             id: channel_id,
             name: r["sender_name"],
             isDirectMessage: true,
             dmUserId: r["sender_id"]
           }
         }}

      _ ->
        accept_from_kv(caller_id, request_id)
    end
  end

  def ignore_message_request(caller_id, request_id) do
    with :ok <- authorize_request_owner(caller_id, request_id) do
      Bootstrap.ensure_tables()
      Db.query("DELETE FROM anticeil_message_requests WHERE id = $1", [request_id])

      kv_reqs = FriendsKv.kv_get_message_requests()

      if Enum.any?(kv_reqs, &(is_map(&1) and &1["id"] == request_id)) do
        FriendsKv.kv_save_message_requests(Enum.reject(kv_reqs, &(&1["id"] == request_id)))
      end

      {:ok, %{success: true, id: request_id}}
    end
  end

  def spam_message_request(caller_id, request_id) do
    with :ok <- authorize_request_owner(caller_id, request_id) do
      Bootstrap.ensure_tables()
      Db.query("UPDATE anticeil_message_requests SET is_spam = TRUE WHERE id = $1", [request_id])

      kv_reqs = FriendsKv.kv_get_message_requests()

      if Enum.any?(kv_reqs, &(is_map(&1) and &1["id"] == request_id)) do
        FriendsKv.kv_save_message_requests(
          Enum.map(kv_reqs, fn r ->
            if r["id"] == request_id, do: Map.put(r, "isSpam", true), else: r
          end)
        )
      end

      {:ok, %{success: true, id: request_id}}
    end
  end

  defp authorize_request_owner(caller_id, request_id) do
    caller = normalize_caller(caller_id)

    if caller == "" do
      {:error, 401, %{error: "UNAUTHORIZED", message: "Autentikasi diperlukan."}}
    else
      owner =
        case Db.query(
               "SELECT receiver_id FROM anticeil_message_requests WHERE id = $1 LIMIT 1",
               [request_id]
             ) do
          {:ok, [row | _]} ->
            to_string(row["receiver_id"])

          _ ->
            case Enum.find(
                   FriendsKv.kv_get_message_requests(),
                   &(is_map(&1) and &1["id"] == request_id)
                 ) do
              nil -> :unknown
              request -> to_string(request["receiverId"] || "")
            end
        end

      cond do
        owner == :unknown -> :ok
        owner == caller -> :ok
        true -> {:error, 403, %{error: "FORBIDDEN", message: "Permintaan pesan ini bukan milik Anda."}}
      end
    end
  end

  defp normalize_caller(caller_id) do
    caller = to_string(caller_id || "") |> String.trim()
    if caller in ["default-user", "me"], do: "", else: caller
  end

  defp accept_from_kv(_caller_id, request_id) do
    kv_reqs = FriendsKv.kv_get_message_requests()
    found = Enum.find(kv_reqs, &(is_map(&1) and &1["id"] == request_id))

    if found do
      sorted_ids = Enum.sort([to_string(found["receiverId"]), to_string(found["senderId"])])
      channel_id = found["channelId"] || "dm-#{Enum.at(sorted_ids, 0)}-#{Enum.at(sorted_ids, 1)}"

      FriendRequests.deliver_note_to_dm_channel(
        %{
          "id" => found["senderId"],
          "name" => found["senderName"],
          "avatar" => found["senderAvatar"]
        },
        found["receiverId"],
        found["initialMessage"] || ""
      )

      FriendsKv.kv_mark_dm_accepted(channel_id)

      FriendsKv.kv_save_message_requests(Enum.reject(kv_reqs, &(&1["id"] == request_id)))

      {:ok,
       %{
         success: true,
         id: request_id,
         channel: %{
           id: channel_id,
           name: found["senderName"],
           isDirectMessage: true,
           dmUserId: found["senderId"]
         }
       }}
    else
      {:ok, %{success: true, id: request_id, channel: nil}}
    end
  end

  defp format_en_date(value) do
    ms = Time.parse_ms(value)

    if ms == 0 do
      ""
    else
      dt = DateTime.from_unix!(ms, :millisecond)

      months =
        ~w(January February March April May June July August September October November December)

      "#{Enum.at(months, dt.month - 1)} #{dt.day}, #{dt.year}"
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
