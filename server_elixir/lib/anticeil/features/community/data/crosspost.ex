defmodule Anticeil.Features.Community.Crosspost do
  alias Anticeil.Core.{Db, Kv, Time}
  alias Anticeil.Features.Community.{Follows, Runtime}
  alias Anticeil.Realtime.Broadcast

  def deliver_followed_channel_crossposts(params) do
    source_channel_id = params.sourceChannelId
    source_message = params.sourceMessage

    cond do
      source_channel_id in [nil, ""] or is_nil(source_message) ->
        0

      is_map(source_message) and source_message["crosspostSource"] != nil ->
        0

      not Follows.is_public_followable_source_channel?(source_channel_id) ->
        0

      true ->
        collections = get_all_follow_collections()

        Enum.reduce(collections, 0, fn {key, list}, delivered_total ->
          {next_list, delivered_in_collection} =
            Enum.reduce(list, {[], 0}, fn follow, {next_list, delivered} ->
              if is_map(follow) and follow["sourceChannelId"] == source_channel_id and
                   follow["targetChannelId"] not in [nil, "", source_channel_id] and
                   follow["enabled"] != false do
                sent = persist_crosspost_message(follow, source_channel_id, source_message)

                {[
                   follow
                   |> Map.put("deliveryCount", to_int(follow["deliveryCount"]) + 1)
                   |> Map.put("lastDeliveredAt", sent["createdAt"])
                   | next_list
                 ], delivered + 1}
              else
                {[follow | next_list], delivered}
              end
            end)

          if delivered_in_collection > 0 do
            Kv.set(key, Enum.reverse(next_list))
          end

          delivered_total + delivered_in_collection
        end)
    end
  end

  def test_followed_channel(params) do
    key = "colony_followed_channels_#{params.colonyId}"
    list = Kv.get(key, [])
    safe = if is_list(list), do: list, else: []
    follow = Enum.find(safe, &(is_map(&1) and &1["id"] == params.followId))

    if is_nil(follow) do
      nil
    else
      if follow["enabled"] == false do
        %{
          ok: false,
          status: 400,
          error: "FOLLOW_PAUSED",
          message:
            "Langganan saluran sedang dijeda. Aktifkan terlebih dahulu untuk menguji pengiriman."
        }
      else
        sent =
          persist_crosspost_message(follow, follow["sourceChannelId"], %{
            "id" => "test_#{System.system_time(:millisecond)}",
            "senderId" => "bot-crosspost-test",
            "senderName" =>
              "#{follow["sourceColonyName"] || "Colony"} ##{follow["sourceChannelName"] || "pengumuman"}",
            "content" =>
              "Pengujian cross-post otomatis dari **#{follow["sourceColonyName"] || "Colony"} ##{follow["sourceChannelName"] || "pengumuman"}** ke **##{follow["targetChannelName"] || follow["targetChannelId"]}** berhasil tersambung."
          })

        next =
          Enum.map(safe, fn f ->
            if is_map(f) and f["id"] == follow["id"] do
              f
              |> Map.put("deliveryCount", to_int(f["deliveryCount"]) + 1)
              |> Map.put("lastDeliveredAt", sent["createdAt"])
            else
              f
            end
          end)

        Kv.set(key, next)

        Broadcast.emit_global("COLONY_FOLLOWED_CHANNEL_UPDATED", %{
          "colonyId" => params.colonyId,
          "followId" => follow["id"],
          "action" => "tested"
        })

        %{
          ok: true,
          message: sent,
          follow: Enum.find(next, &(is_map(&1) and &1["id"] == follow["id"]))
        }
      end
    end
  end

  defp get_all_follow_collections do
    from_memory =
      Kv.entries()
      |> Enum.filter(fn {key, value} ->
        String.starts_with?(key, "colony_followed_channels_") and is_list(value)
      end)
      |> Map.new()

    from_db =
      case Db.query(
             "SELECT key, value FROM anticeil_key_value WHERE key LIKE 'colony_followed_channels_%'"
           ) do
        {:ok, rows} ->
          Enum.reduce(rows, %{}, fn row, acc ->
            parsed = Runtime.parse_json_safe(row["value"], [])

            if is_list(parsed) and not Map.has_key?(acc, row["key"]) do
              Map.put(acc, row["key"], parsed)
            else
              acc
            end
          end)

        _ ->
          %{}
      end

    from_memory
    |> Map.merge(from_db, fn _key, memory_list, _db_list -> memory_list end)
    |> Enum.to_list()
  end

  defp persist_crosspost_message(follow, source_channel_id, source_message) do
    now_iso = Time.now_iso()

    crosspost_source = %{
      "sourceChannelId" => source_channel_id,
      "sourceChannelName" =>
        follow["sourceChannelName"] || Runtime.get_channel_name(source_channel_id, "pengumuman"),
      "sourceColonyId" => follow["sourceColonyId"] || "",
      "sourceColonyName" => follow["sourceColonyName"] || "Colony",
      "originalMessageId" => source_message["id"],
      "originalSenderName" => source_message["senderName"] || "Pengguna Anticeil"
    }

    cross_msg = %{
      "id" => "msg-xpost-#{System.system_time(:millisecond)}-#{random_hex(3)}",
      "channelId" => follow["targetChannelId"],
      "senderId" => source_message["senderId"] || "bot-crosspost",
      "senderName" =>
        source_message["senderName"] ||
          "#{crosspost_source["sourceColonyName"]} ##{crosspost_source["sourceChannelName"]}",
      "senderEmail" => source_message["senderEmail"] || "crosspost@anticeil.internal",
      "senderAvatar" => source_message["senderAvatar"] || nil,
      "senderRole" => "bot",
      "content" => source_message["content"] || "",
      "createdAt" => now_iso,
      "attachments" =>
        if(is_list(source_message["attachments"]), do: source_message["attachments"], else: []),
      "reactions" => %{},
      "replyTo" => nil,
      "crosspostSource" => crosspost_source
    }

    Db.query(
      """
      INSERT INTO anticeil_community_messages
      (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, reply_to, crosspost_source)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      """,
      [
        cross_msg["id"],
        cross_msg["channelId"],
        cross_msg["senderId"],
        cross_msg["senderName"],
        cross_msg["senderEmail"],
        cross_msg["senderAvatar"],
        cross_msg["senderRole"],
        cross_msg["content"],
        Jason.encode!(cross_msg["attachments"]),
        Jason.encode!(cross_msg["reactions"]),
        Time.parse_ms(now_iso) |> DateTime.from_unix!(:millisecond),
        nil,
        Jason.encode!(crosspost_source)
      ]
    )

    target_key = "colony_messages_#{follow["targetChannelId"]}"
    existing = Kv.get(target_key, [])
    existing = if is_list(existing), do: existing, else: []
    Kv.set(target_key, existing ++ [cross_msg])

    Broadcast.emit_global("COMMUNITY_CHAT_MESSAGE", cross_msg)

    cross_msg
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

  defp random_hex(bytes), do: :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)
end
