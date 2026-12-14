defmodule Anticeil.Features.Community.Engine.MessageDelete do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Features.Community.Engine.{Bootstrap, KvParity, Purge}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Moderation.{Messages, Permissions, Safety}

  def delete_message(caller_id, message_id, scope \\ "everyone") do
    Bootstrap.ensure_tables()
    scope = String.downcase(to_string(scope || "everyone"))

    {channel_id, msg_sender_id, msg_sender_name, msg_preview} =
      locate_message(message_id, %{channel: nil, sender: nil, name: nil, preview: ""})

    if channel_id in [nil, ""] do
      {:error, 404, %{message: "Pesan tidak ditemukan."}}
    else
      access = Messages.verify_channel_access(caller_id, channel_id)

      if not access.ok do
        {:error, access[:status] || 403, %{error: access[:error], message: access[:message]}}
      else
        del_meta = Safety.load_colony_safety_context(nil, channel_id)
        is_author = msg_sender_id not in [nil, ""] and to_string(msg_sender_id) == caller_id
        is_moderator_delete = scope != "me" and del_meta.hubId not in [nil, ""] and not is_author

        permission_error =
          if scope != "me" and not is_author do
            if del_meta.hubId in [nil, "", "anticeil"] do
              {:error, 403,
               %{error: "FORBIDDEN", message: "Anda hanya dapat menghapus pesan milik sendiri."}}
            else
              case Permissions.assert_colony_moderation_permission(
                     del_meta.hubId,
                     caller_id,
                     "manage_messages"
                   ) do
                {:ok, _} ->
                  nil

                {:error, error} ->
                  {:error, error.status, %{error: error.error, message: error.message}}
              end
            end
          end

        if permission_error do
          permission_error
        else
          if scope == "me" and caller_id not in [nil, "", "default-user"] do
            case Db.query(
                   """
                   INSERT INTO anticeil_message_hides (message_id, user_id, hidden_at)
                   VALUES ($1, $2, NOW())
                   ON CONFLICT (message_id, user_id) DO NOTHING
                   """,
                   [message_id, caller_id]
                 ) do
              {:ok, _} ->
                Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MESSAGE_DELETED", %{
                  "id" => message_id,
                  "channelId" => channel_id,
                  "deletedForUserId" => caller_id
                })

                {:ok, %{success: true, id: message_id, channelId: channel_id, scope: "me"}}

              _ ->
                delete_for_everyone(
                  caller_id,
                  message_id,
                  channel_id,
                  msg_sender_id,
                  msg_sender_name,
                  msg_preview,
                  is_moderator_delete,
                  del_meta
                )
            end
          else
            delete_for_everyone(
              caller_id,
              message_id,
              channel_id,
              msg_sender_id,
              msg_sender_name,
              msg_preview,
              is_moderator_delete,
              del_meta
            )
          end
        end
      end
    end
  end

  defp delete_for_everyone(
         _caller_id,
         message_id,
         channel_id,
         msg_sender_id,
         msg_sender_name,
         msg_preview,
         is_moderator_delete,
         del_meta
       ) do
    Db.query("DELETE FROM anticeil_community_messages WHERE id = $1", [message_id])
    Db.query("DELETE FROM anticeil_message_hides WHERE message_id = $1", [message_id])
    Purge.purge_media_for_messages([message_id])

    State.update(:memory_messages, fn existing ->
      existing = if is_map(existing), do: existing, else: %{}

      {next, _found} =
        Enum.reduce(existing, {%{}, nil}, fn {key, list}, {acc, found} ->
          if found == nil and is_list(list) do
            case Enum.find_index(list, &(is_map(&1) and &1["id"] == message_id)) do
              nil -> {Map.put(acc, key, list), found}
              index -> {Map.put(acc, key, List.delete_at(list, index)), key}
            end
          else
            {Map.put(acc, key, list), found}
          end
        end)

      next
    end)

    KvParity.persist_core_store_kv("messages", State.get(:memory_messages))

    if is_moderator_delete and del_meta.hubId not in [nil, ""] do
      Audit.record_colony_audit_log(%{
        hubId: del_meta.hubId,
        action: "MESSAGE_DELETED",
        actorName: "Moderator",
        targetName: msg_sender_name || msg_sender_id || message_id,
        targetId: msg_sender_id || message_id,
        details: %{
          "messageId" => message_id,
          "channelId" => channel_id,
          "preview" => msg_preview
        }
      })
    end

    Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MESSAGE_DELETED", %{
      "id" => message_id,
      "channelId" => channel_id
    })

    {:ok, %{success: true, id: message_id, channelId: channel_id, scope: "everyone"}}
  end

  defp locate_message(message_id, acc) do
    case Db.query(
           "SELECT channel_id, sender_id, sender_name, content FROM anticeil_community_messages WHERE id = $1",
           [message_id]
         ) do
      {:ok, [row | _]} ->
        {
          row["channel_id"],
          row["sender_id"],
          row["sender_name"],
          String.slice(to_string(row["content"] || ""), 0, 80)
        }

      _ ->
        memory = State.get(:memory_messages) || %{}

        Enum.find_value(memory, {acc.channel, acc.sender, acc.name, acc.preview}, fn {key, list} ->
          if is_list(list) do
            case Enum.find(list, &(is_map(&1) and &1["id"] == message_id)) do
              nil ->
                nil

              found ->
                {key, found["senderId"] || acc.sender, found["senderName"] || acc.name,
                 String.slice(to_string(found["content"] || ""), 0, 80)}
            end
          end
        end)
    end
  end

  def clear_dm_history(caller_id, channel_id, peer_id \\ "", scope \\ "me") do
    Bootstrap.ensure_tables()
    peer_id = to_string(peer_id || "")
    scope = if scope in ["me", "everyone"], do: scope, else: "me"

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      if channel_id in [nil, ""] or not String.starts_with?(channel_id, "dm-") do
        {:error, 400, %{message: "Hanya riwayat DM yang dapat dihapus dari endpoint ini."}}
      else
        case Messages.verify_channel_access(caller_id, channel_id) do
          %{ok: false} = access ->
            {:error, access[:status] || 403, %{error: access[:error], message: access[:message]}}

          _ ->
            if scope == "everyone" do
              do_clear_dm_history_for_everyone(caller_id, channel_id, peer_id)
            else
              do_clear_dm_history(caller_id, channel_id, peer_id)
            end
        end
      end
    end
  end

  defp do_clear_dm_history_for_everyone(caller_id, channel_id, peer_id) do
    candidate_ids = dm_candidate_ids(caller_id, channel_id, peer_id)
    Purge.purge_channels(candidate_ids)
    broadcast_dm_history_cleared(channel_id, candidate_ids, caller_id, true)

    {:ok,
     %{
       success: true,
       channelId: channel_id,
       clearedIds: candidate_ids,
       permanentlyDeleted: true,
       forEveryone: true
     }}
  end

  defp do_clear_dm_history(caller_id, channel_id, peer_id) do
    candidate_ids = dm_candidate_ids(caller_id, channel_id, peer_id)

    Enum.each(candidate_ids, fn candidate_id ->
      Db.query(
        """
        INSERT INTO anticeil_dm_clears (channel_id, user_id, cleared_at)
        VALUES ($1, $2, NOW())
        ON CONFLICT (channel_id, user_id)
        DO UPDATE SET cleared_at = NOW()
        """,
        [candidate_id, caller_id]
      )
    end)

    {permanently_deleted, purged} =
      if peer_id == "" do
        {false, false}
      else
        clear_both_sides(candidate_ids, caller_id, peer_id)
      end

    if permanently_deleted do
      State.update(:memory_messages, fn existing ->
        existing = if is_map(existing), do: existing, else: %{}
        Map.drop(existing, candidate_ids)
      end)

      KvParity.persist_core_store_kv("messages", State.get(:memory_messages))
    end

    broadcast_dm_history_cleared(channel_id, candidate_ids, caller_id, purged)

    {:ok,
     %{
       success: true,
       channelId: channel_id,
       clearedIds: candidate_ids,
       permanentlyDeleted: permanently_deleted,
       forEveryone: purged
     }}
  end

  defp clear_both_sides(candidate_ids, caller_id, peer_id) do
    case Db.query(
           """
           SELECT
               MAX(CASE WHEN user_id = $2 THEN cleared_at END) AS my_cleared,
               MAX(CASE WHEN user_id = $3 THEN cleared_at END) AS peer_cleared
           FROM anticeil_dm_clears
           WHERE channel_id = ANY($1) AND user_id IN ($2, $3)
           """,
           [candidate_ids, caller_id, peer_id]
         ) do
      {:ok, [row | _]} ->
        my_cleared = row["my_cleared"]
        peer_cleared = row["peer_cleared"]

        if my_cleared && peer_cleared do
          cutoff =
            if Anticeil.Core.Time.parse_ms(my_cleared) <
                 Anticeil.Core.Time.parse_ms(peer_cleared),
               do: my_cleared,
               else: peer_cleared

          message_ids = message_ids_up_to(candidate_ids, cutoff)
          Purge.purge_media_for_messages(message_ids)

          if message_ids != [] do
            Db.query("DELETE FROM anticeil_message_hides WHERE message_id = ANY($1::text[])", [
              message_ids
            ])

            Db.query("DELETE FROM anticeil_community_messages WHERE id = ANY($1::text[])", [
              message_ids
            ])
          end

          purged = not messages_exist?(candidate_ids)
          if purged, do: Purge.purge_channels(candidate_ids)
          {true, purged}
        else
          {false, false}
        end

      _ ->
        {false, false}
    end
  end

  defp message_ids_up_to(channel_ids, cutoff) do
    case Db.query(
           "SELECT id FROM anticeil_community_messages WHERE channel_id = ANY($1) AND created_at <= $2",
           [channel_ids, cutoff]
         ) do
      {:ok, rows} -> Enum.map(rows, & &1["id"])
      _ -> []
    end
  end

  defp messages_exist?(channel_ids) do
    case Db.query(
           "SELECT 1 FROM anticeil_community_messages WHERE channel_id = ANY($1) LIMIT 1",
           [
             channel_ids
           ]
         ) do
      {:ok, [_ | _]} -> true
      _ -> false
    end
  end

  defp dm_candidate_ids(caller_id, channel_id, peer_id) do
    MapSet.new([to_string(channel_id)])
    |> then(fn set ->
      if peer_id == "" do
        set
      else
        sorted = Enum.sort([caller_id, peer_id])

        set
        |> MapSet.put("dm-#{Enum.at(sorted, 0)}-#{Enum.at(sorted, 1)}")
        |> MapSet.put("dm-#{caller_id}-#{peer_id}")
        |> MapSet.put("dm-#{peer_id}-#{caller_id}")
        |> MapSet.put("dm-#{peer_id}")
        |> MapSet.put("dm-#{caller_id}")
      end
    end)
    |> MapSet.to_list()
  end

  defp broadcast_dm_history_cleared(channel_id, candidate_ids, cleared_by, for_everyone) do
    Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_DM_HISTORY_CLEARED", %{
      "channelId" => to_string(channel_id),
      "candidateIds" => candidate_ids,
      "clearedBy" => cleared_by,
      "forEveryone" => for_everyone
    })
  end
end
