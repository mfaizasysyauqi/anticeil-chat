defmodule AnticeilChatApi.Features.Community.Engine.GiftClaim do
  alias AnticeilChatApi.Core.Db
  alias AnticeilChatApi.Features.Community.Engine.KvParity
  alias AnticeilChatApi.Realtime

  def claim_gift(message_id, user_name \\ "You") do
    now_iso = AnticeilChatApi.Core.Time.now_iso()

    updated =
      case Db.query("SELECT * FROM anticeil_community_messages WHERE id = $1", [message_id]) do
        {:ok, [row | _]} ->
          attachments =
            case row["attachments"] do
              value when is_binary(value) ->
                case Jason.decode(value) do
                  {:ok, decoded} when is_list(decoded) -> decoded
                  _ -> []
                end

              value when is_list(value) ->
                value

              _ ->
                []
            end

          next_attachments =
            Enum.map(attachments, fn att ->
              if is_map(att) and att["type"] == "gift" do
                gift_data =
                  if(is_map(att["giftData"]), do: att["giftData"], else: %{})
                  |> Map.put("claimed", true)
                  |> Map.put("claimedBy", user_name)
                  |> Map.put("claimedAt", now_iso)

                Map.put(att, "giftData", gift_data)
              else
                att
              end
            end)

          Db.query(
            "UPDATE anticeil_community_messages SET attachments = $1::jsonb WHERE id = $2",
            [
              Jason.encode!(next_attachments),
              message_id
            ]
          )

          %{
            "id" => row["id"],
            "channelId" => row["channel_id"],
            "attachments" => next_attachments
          }

        _ ->
          nil
      end

    updated = updated || claim_from_memory(message_id, user_name, now_iso)

    if updated do
      Realtime.emit_global("COMMUNITY_GIFT_CLAIMED", updated)
    end

    %{success: true, messageId: message_id, claimedBy: user_name}
  end

  defp claim_from_memory(message_id, user_name, now_iso) do
    found =
      AnticeilChatApi.Features.Community.Engine.State.get(:memory_messages)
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
        nil

      {channel_id, message} ->
        next_attachments =
          Enum.map(message["attachments"], fn att ->
            if is_map(att) and att["type"] == "gift" do
              gift_data =
                if(is_map(att["giftData"]), do: att["giftData"], else: %{})
                |> Map.put("claimed", true)
                |> Map.put("claimedBy", user_name)
                |> Map.put("claimedAt", now_iso)

              Map.put(att, "giftData", gift_data)
            else
              att
            end
          end)

        AnticeilChatApi.Features.Community.Engine.State.update(:memory_messages, fn existing ->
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
          AnticeilChatApi.Features.Community.Engine.State.get(:memory_messages)
        )

        %{"id" => message_id, "channelId" => channel_id, "attachments" => next_attachments}
    end
  end
end
