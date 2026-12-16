defmodule Anticeil.Features.Community.Engine.GiftClaim do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Engine.KvParity

  @recipient_keys ["recipientUserId", "recipientId", "toUserId", "targetUserId"]
  @invalid_callers ["", "default-user", "me"]

  def claim_gift(caller_id, message_id) do
    caller_id = to_string(caller_id || "") |> String.trim()
    now_iso = Anticeil.Core.Time.now_iso()

    if caller_id in @invalid_callers do
      {:error, 401,
       %{error: "UNAUTHORIZED", message: "Autentikasi diperlukan untuk mengklaim hadiah."}}
    else
      display_name = display_name(caller_id)

      case claim_in_db(message_id, caller_id, display_name, now_iso) do
        {:ok, updated} ->
          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_GIFT_CLAIMED", updated)
          %{success: true, messageId: message_id, claimedBy: display_name}

        {:error, _, _} = error ->
          error

        :not_found ->
          case claim_from_memory(message_id, caller_id, display_name, now_iso) do
            {:ok, updated} ->
              Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_GIFT_CLAIMED", updated)
              %{success: true, messageId: message_id, claimedBy: display_name}

            {:error, _, _} = error ->
              error

            :not_found ->
              {:error, 404, %{error: "NOT_FOUND", message: "Pesan hadiah tidak ditemukan."}}
          end
      end
    end
  end

  defp claim_in_db(message_id, caller_id, display_name, now_iso) do
    case Db.query("SELECT * FROM anticeil_community_messages WHERE id = $1", [message_id]) do
      {:ok, [row | _]} ->
        attachments = decode_attachments(row["attachments"])

        case claim_attachments(attachments, caller_id, display_name, now_iso) do
          {:ok, next_attachments} ->
            Db.query(
              "UPDATE anticeil_community_messages SET attachments = $1::jsonb WHERE id = $2",
              [Jason.encode!(next_attachments), message_id]
            )

            {:ok,
             %{
               "id" => row["id"],
               "channelId" => row["channel_id"],
               "attachments" => next_attachments
             }}

          {:error, _, _} = error ->
            error
        end

      _ ->
        :not_found
    end
  end

  defp claim_from_memory(message_id, caller_id, display_name, now_iso) do
    found =
      Anticeil.Features.Community.Runtime.State.get(:memory_messages)
      |> Enum.find_value(fn {channel_id, list} ->
        if is_list(list) do
          case Enum.find(
                 list,
                 &(is_map(&1) and &1["id"] == message_id and is_list(&1["attachments"]))
               ) do
            nil -> nil
            message -> {channel_id, message}
          end
        end
      end)

    case found do
      nil ->
        :not_found

      {channel_id, message} ->
        case claim_attachments(message["attachments"], caller_id, display_name, now_iso) do
          {:error, _, _} = error ->
            error

          {:ok, next_attachments} ->
            Anticeil.Features.Community.Runtime.State.update(:memory_messages, fn existing ->
              existing = if is_map(existing), do: existing, else: %{}

              Map.update(existing, channel_id, [], fn list ->
                Enum.map(list, fn item ->
                  if is_map(item) and item["id"] == message_id,
                    do: Map.put(item, "attachments", next_attachments),
                    else: item
                end)
              end)
            end)

            KvParity.persist_core_store_kv(
              "messages",
              Anticeil.Features.Community.Runtime.State.get(:memory_messages)
            )

            {:ok,
             %{"id" => message_id, "channelId" => channel_id, "attachments" => next_attachments}}
        end
    end
  end

  defp claim_attachments(attachments, caller_id, display_name, now_iso) do
    gifts = Enum.filter(attachments, &(is_map(&1) and &1["type"] == "gift"))

    unauthorized =
      Enum.find(gifts, fn att ->
        recipient = gift_recipient(att["giftData"])
        recipient not in [nil, ""] and recipient != caller_id
      end)

    if unauthorized do
      {:error, 403, %{error: "FORBIDDEN", message: "Hadiah ini bukan untuk Anda."}}
    else
      next =
        Enum.map(attachments, fn att ->
          if is_map(att) and att["type"] == "gift" do
            gift_data = if is_map(att["giftData"]), do: att["giftData"], else: %{}

            gift_data =
              if gift_data["claimed"] == true do
                gift_data
              else
                gift_data
                |> Map.put("claimed", true)
                |> Map.put("claimedBy", display_name)
                |> Map.put("claimedAt", now_iso)
              end

            Map.put(att, "giftData", gift_data)
          else
            att
          end
        end)

      {:ok, next}
    end
  end

  defp gift_recipient(gift_data) when is_map(gift_data) do
    Enum.find_value(@recipient_keys, fn key ->
      value = gift_data[key]
      if value in [nil, ""], do: nil, else: to_string(value)
    end)
  end

  defp gift_recipient(_), do: nil

  defp decode_attachments(value) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} when is_list(decoded) -> decoded
      _ -> []
    end
  end

  defp decode_attachments(value) when is_list(value), do: value
  defp decode_attachments(_), do: []

  defp display_name(user_id) do
    profile = Anticeil.Core.Users.get_db_user_profile(user_id)

    name =
      if is_map(profile) do
        profile[:name] || profile["name"] || profile[:displayName] || profile["displayName"]
      end

    case to_string(name || "") |> String.trim() do
      "" -> "User"
      trimmed -> trimmed
    end
  end
end
