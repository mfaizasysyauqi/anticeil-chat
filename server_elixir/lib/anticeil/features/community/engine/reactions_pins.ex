defmodule Anticeil.Features.Community.Engine.ReactionsPins do
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Billing.Plans
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Features.Community.Engine.{Bootstrap, Channels, Users}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Moderation.{Members, Messages, Permissions, Safety}
  alias Anticeil.Features.Community.Notifications.Dispatch

  def toggle_reaction(caller_id, message_id, emoji, is_super \\ false, user_name \\ nil) do
    Bootstrap.ensure_tables()
    super_mode = is_super == true

    if super_mode and Plans.get_effective_user_plan(caller_id) == "free" do
      {:error, 403,
       %{
         error: "SUPER_REACTION_REQUIRES_PAID",
         message: "Super Reactions tersedia untuk pelanggan Pollen, Nectar, dan Royal Enterprise."
       }}
    else
      {channel_id, msg_sender_id, msg_content, reactions, super_reactions} =
        load_reaction_state(message_id)

      access_block =
        if channel_id not in [nil, ""] do
          access = Messages.verify_channel_access(caller_id, channel_id)
          if access.ok, do: nil, else: {access[:status] || 403, access[:error], access[:message]}
        end

      if access_block do
        {status, error, message} = access_block
        {:error, status, %{error: error, message: message}}
      else
        timeout_block =
          if channel_id not in [nil, ""] do
            safety_ctx = Safety.load_colony_safety_context(nil, channel_id)

            if safety_ctx.hubId do
              case Members.get_active_member_timeout(safety_ctx.hubId, caller_id) do
                nil -> nil
                timeout -> timeout
              end
            end
          end

        if timeout_block do
          {:error, 403,
           %{
             error: "USER_TIMED_OUT",
             message:
               "Anda tidak dapat memberikan reaksi karena sedang dalam timeout hingga #{format_id_datetime(timeout_block.until)}."
           }}
        else
          {reactions, super_reactions, added} =
            apply_reaction(reactions, super_reactions, emoji, caller_id, super_mode)

          update_reactions_db(message_id, reactions, super_reactions)

          if channel_id not in [nil, ""] do
            State.update(:memory_messages, fn existing ->
              existing = if is_map(existing), do: existing, else: %{}

              Map.update(existing, channel_id, [], fn list ->
                Enum.map(list, fn message ->
                  if is_map(message) and message["id"] == message_id,
                    do:
                      message
                      |> Map.put("reactions", reactions)
                      |> Map.put("superReactions", super_reactions),
                    else: message
                end)
              end)
            end)

            Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
              "messages",
              State.get(:memory_messages)
            )
          end

          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_REACTION_UPDATED", %{
            "id" => message_id,
            "channelId" => channel_id,
            "reactions" => reactions,
            "superReactions" => super_reactions
          })

          if added and emoji not in [nil, ""] and msg_sender_id not in [nil, ""] and
               msg_sender_id != caller_id do
            meta = Channels.resolve_channel_meta(channel_id) || %{}
            reactor_name = user_name || Users.get_profile(caller_id)["name"] || "Anggota"

            Dispatch.dispatch_user_notifications(%{
              recipientIds: [msg_sender_id],
              actorId: caller_id,
              actorName: reactor_name,
              type: "reaction",
              title: "Reaksi #{emoji} di ##{meta[:channelName] || "general"}",
              summary:
                "#{reactor_name} bereaksi #{emoji} pada pesan Anda: \"#{String.slice(msg_content || "[Lampiran]", 0, 70)}\"",
              channelId: channel_id,
              channelName: meta[:channelName] || "general",
              colonyId: if(meta[:hubId] in [nil, "anticeil"], do: nil, else: meta[:hubId]),
              hubName: meta[:hubName],
              messageId: message_id,
              messageOwnerId: msg_sender_id,
              isMention: false
            })
          end

          {:ok,
           %{
             id: message_id,
             channelId: channel_id,
             reactions: reactions,
             superReactions: super_reactions
           }}
        end
      end
    end
  end

  defp load_reaction_state(message_id) do
    db_state =
      case Db.query(
             "SELECT channel_id, reactions, super_reactions, sender_id, content FROM anticeil_community_messages WHERE id = $1",
             [message_id]
           ) do
        {:ok, [row | _]} ->
          {row["channel_id"], row["sender_id"], row["content"] || "",
           parse_json(row["reactions"], %{}), parse_json(row["super_reactions"], %{})}

        _ ->
          nil
      end

    case db_state do
      nil ->
        memory = State.get(:memory_messages) || %{}

        Enum.find_value(memory, {nil, nil, "", %{}, %{}}, fn {key, list} ->
          if is_list(list) do
            case Enum.find(list, &(is_map(&1) and &1["id"] == message_id)) do
              nil ->
                nil

              message ->
                {key, message["senderId"], message["content"] || "", message["reactions"] || %{},
                 message["superReactions"] || %{}}
            end
          end
        end)

      state ->
        state
    end
  end

  defp apply_reaction(reactions, super_reactions, emoji, caller_id, super_mode) do
    if emoji in [nil, ""] do
      {reactions, super_reactions, false}
    else
      target = if super_mode, do: super_reactions, else: reactions
      list = if is_list(target[emoji]), do: target[emoji], else: []

      if caller_id in list do
        next_list = Enum.reject(list, &(&1 == caller_id))

        next_bucket =
          if next_list == [],
            do: Map.delete(target, emoji),
            else: Map.put(target, emoji, next_list)

        if super_mode,
          do: {reactions, next_bucket, false},
          else: {next_bucket, super_reactions, false}
      else
        next_bucket = Map.put(target, emoji, list ++ [caller_id])

        if super_mode,
          do: {reactions, next_bucket, true},
          else: {next_bucket, super_reactions, true}
      end
    end
  end

  defp update_reactions_db(message_id, reactions, super_reactions) do
    Db.query(
      "UPDATE anticeil_community_messages SET reactions = $1::jsonb, super_reactions = $2::jsonb WHERE id = $3",
      [Jason.encode!(reactions), Jason.encode!(super_reactions), message_id]
    )
  end

  def get_pins(caller_id, channel_id) do
    Bootstrap.ensure_tables()

    case Messages.verify_channel_access(caller_id, channel_id) do
      %{ok: false} = access ->
        {:error, access[:status] || 403, %{error: access[:error], message: access[:message]}}

      _ ->
        db_pins =
          case Db.query(
                 "SELECT * FROM anticeil_community_messages WHERE channel_id = $1 AND is_pinned = true ORDER BY pinned_at DESC LIMIT 50",
                 [channel_id]
               ) do
            {:ok, rows} -> Enum.map(rows, &map_pinned_row/1)
            _ -> nil
          end

        case db_pins do
          nil ->
            memory = State.get(:memory_messages) || %{}
            list = if is_map(memory), do: memory[channel_id] || [], else: []
            {:ok, Enum.filter(list, &(is_map(&1) and &1["isPinned"] == true))}

          pins ->
            {:ok, pins}
        end
    end
  end

  def toggle_pin(caller_id, target_id, channel_id \\ nil, user_name \\ nil) do
    Bootstrap.ensure_tables()

    resolved_channel =
      if channel_id in [nil, ""] and target_id not in [nil, ""] do
        case Db.query(
               "SELECT channel_id FROM anticeil_community_messages WHERE id = $1 LIMIT 1",
               [target_id]
             ) do
          {:ok, [%{"channel_id" => ch} | _]} -> ch
          _ -> nil
        end
      else
        channel_id
      end

    access_block =
      if resolved_channel not in [nil, ""] do
        access = Messages.verify_channel_access(caller_id, resolved_channel)

        cond do
          not access.ok ->
            {access[:status] || 403, access[:error], access[:message]}

          access[:hubId] not in [nil, "", "anticeil"] ->
            case Permissions.assert_colony_moderation_permission(
                   access.hubId,
                   caller_id,
                   "manage_messages"
                 ) do
              {:ok, _} -> nil
              {:error, error} -> {error.status, error.error, error.message}
            end

          true ->
            nil
        end
      end

    if access_block do
      {status, error, message} = access_block
      {:error, status, %{error: error, message: message}}
    else
      do_toggle_pin(caller_id, target_id, user_name)
    end
  end

  defp do_toggle_pin(_caller_id, nil, _user_name),
    do: {:error, 404, %{message: "Message not found"}}

  defp do_toggle_pin(caller_id, target_id, user_name) do
    now_dt = DateTime.utc_now()
    now_iso = Time.to_js_iso(now_dt)
    display_name = user_name || "Admin"

    db_result =
      case Db.query("SELECT * FROM anticeil_community_messages WHERE id = $1", [target_id]) do
        {:ok, [row | _]} ->
          next_pinned = row["is_pinned"] != true
          pinned_at = if next_pinned, do: now_dt, else: nil
          pinned_by = if next_pinned, do: display_name, else: nil

          Db.query(
            "UPDATE anticeil_community_messages SET is_pinned = $1, pinned_at = $2, pinned_by = $3, updated_at = $4 WHERE id = $5",
            [next_pinned, pinned_at, pinned_by, now_dt, target_id]
          )

          %{
            "id" => row["id"],
            "channelId" => row["channel_id"],
            "senderId" => row["sender_id"],
            "senderName" => row["sender_name"],
            "senderEmail" => row["sender_email"],
            "senderAvatar" => row["sender_avatar"] || nil,
            "senderRole" => row["sender_role"] || "member",
            "content" => row["content"],
            "createdAt" => Time.to_js_iso(row["created_at"]),
            "attachments" => parse_json(row["attachments"], []),
            "reactions" => parse_json(row["reactions"], %{}),
            "isPinned" => next_pinned,
            "pinnedAt" => if(next_pinned, do: now_iso, else: nil),
            "pinnedBy" => pinned_by
          }

        _ ->
          nil
      end

    updated =
      db_result ||
        Enum.find_value(State.get(:memory_messages) || %{}, fn {_key, list} ->
          if is_list(list) do
            Enum.find(list, &(is_map(&1) and &1["id"] == target_id))
          end
        end)

    case updated do
      nil ->
        {:error, 404, %{message: "Message not found"}}

      updated ->
        updated =
          if db_result do
            updated
          else
            next_pinned = updated["isPinned"] != true

            updated =
              updated
              |> Map.put("isPinned", next_pinned)
              |> Map.put("pinnedAt", if(next_pinned, do: now_iso, else: nil))
              |> Map.put("pinnedBy", if(next_pinned, do: display_name, else: nil))

            update_memory_message(target_id, fn message ->
              message
              |> Map.put("isPinned", next_pinned)
              |> Map.put("pinnedAt", updated["pinnedAt"])
              |> Map.put("pinnedBy", updated["pinnedBy"])
            end)

            updated
          end

        pin_meta = Channels.resolve_channel_meta(updated["channelId"]) || %{}

        if pin_meta[:hubId] not in [nil, "", "anticeil"] do
          Audit.record_colony_audit_log(%{
            hubId: pin_meta.hubId,
            action: if(updated["isPinned"], do: "MESSAGE_PINNED", else: "MESSAGE_UNPINNED"),
            actorId: caller_id,
            targetName: "##{pin_meta[:channelName] || "general"}",
            targetId: updated["id"],
            details: %{
              "messageId" => updated["id"],
              "channelId" => updated["channelId"],
              "content" => String.slice(updated["content"] || "", 0, 60)
            }
          })
        end

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MESSAGE_PINNED", updated)

        if updated["isPinned"] != true do
          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MESSAGE_UNPINNED", updated)
        end

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MESSAGE_UPDATED", updated)
        {:ok, updated}
    end
  end

  defp update_memory_message(target_id, fun) do
    State.update(:memory_messages, fn existing ->
      existing = if is_map(existing), do: existing, else: %{}

      Map.new(existing, fn {key, list} ->
        {key,
         if is_list(list) do
           Enum.map(list, fn message ->
             if is_map(message) and message["id"] == target_id, do: fun.(message), else: message
           end)
         else
           list
         end}
      end)
    end)
  end

  defp map_pinned_row(r) do
    %{
      "id" => r["id"],
      "channelId" => r["channel_id"],
      "senderId" => r["sender_id"],
      "senderName" => r["sender_name"],
      "senderEmail" => r["sender_email"],
      "senderAvatar" => r["sender_avatar"] || nil,
      "senderRole" => r["sender_role"] || "member",
      "content" => r["content"],
      "createdAt" => Time.to_js_iso(r["created_at"]),
      "attachments" => parse_json(r["attachments"], []),
      "reactions" => parse_json(r["reactions"], %{}),
      "superReactions" => parse_json(r["super_reactions"], %{}),
      "isPinned" => true,
      "pinnedAt" => Time.to_js_iso(r["pinned_at"]),
      "pinnedBy" => r["pinned_by"] || nil,
      "replyTo" => parse_json(r["reply_to"], nil),
      "crosspostSource" => parse_json(r["crosspost_source"], nil)
    }
  end

  defp format_id_datetime(iso) do
    ms = Time.parse_ms(iso)

    if ms == 0 do
      to_string(iso)
    else
      dt = DateTime.from_unix!(ms, :millisecond)
      "#{dt.day}/#{dt.month}/#{dt.year} #{pad2(dt.hour)}.#{pad2(dt.minute)}.#{pad2(dt.second)}"
    end
  end

  defp pad2(value), do: value |> Integer.to_string() |> String.pad_leading(2, "0")

  defp parse_json(nil, fallback), do: fallback

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, _fallback), do: value
end
