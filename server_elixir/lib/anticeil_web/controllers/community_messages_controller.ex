defmodule AnticeilChatApiWeb.CommunityMessagesController do
  use AnticeilChatApiWeb, :controller

  import AnticeilChatApiWeb.Helpers

  alias AnticeilChatApi.Core.{Db, Kv, Time, Users}
  alias AnticeilChatApi.Features.Billing.Plans
  alias AnticeilChatApi.Features.Community.{Audit, Automod}
  alias AnticeilChatApi.Features.Community.Moderation.{Messages, Permissions, Safety}

  def poll_vote(conn, %{"messageId" => message_id} = body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        channel_id = body["channelId"] |> to_string_or_empty()

        resolved_channel_id =
          if channel_id == "" do
            case Db.query(
                   "SELECT channel_id FROM anticeil_community_messages WHERE id = $1 LIMIT 1",
                   [message_id]
                 ) do
              {:ok, [%{"channel_id" => ch} | _]} -> to_string(ch || "")
              _ -> ""
            end
          else
            channel_id
          end

        if resolved_channel_id == "" do
          apply_poll_vote(conn, user_id, message_id, body, channel_id)
        else
          access = Messages.verify_channel_access(user_id, resolved_channel_id)

          if not access.ok do
            conn
            |> put_status(access[:status] || 403)
            |> json(%{error: access[:error], message: access[:message]})
          else
            apply_poll_vote(conn, user_id, message_id, body, channel_id)
          end
        end
    end
  end

  defp apply_poll_vote(conn, user_id, message_id, body, channel_id) do
    answer_ids =
      case body["answerIds"] do
        list when is_list(list) -> Enum.map(list, &to_string/1)
        _ -> []
      end

    update_poll = fn poll ->
      if is_map(poll) do
        answers =
          if(is_list(poll["answers"]), do: poll["answers"], else: [])
          |> Enum.map(fn answer ->
            selected = to_string(answer["id"]) in answer_ids

            existing_votes =
              if(is_list(answer["votes"]), do: answer["votes"], else: [])
              |> Enum.reject(&(to_string(&1) == user_id))

            next_votes = if selected, do: existing_votes ++ [user_id], else: existing_votes
            Map.put(answer, "votes", next_votes)
          end)

        Map.put(poll, "answers", answers)
      else
        poll
      end
    end

    case Db.query("SELECT attachments FROM anticeil_community_messages WHERE id = $1 LIMIT 1", [
           message_id
         ]) do
      {:ok, [%{"attachments" => attachments} | _]} when not is_nil(attachments) ->
        atts =
          case attachments do
            value when is_binary(value) ->
              case Jason.decode(value) do
                {:ok, decoded} -> decoded
                _ -> nil
              end

            value ->
              value
          end

        if is_list(atts) do
          updated_atts =
            Enum.map(atts, fn att ->
              if is_map(att) and att["type"] == "poll",
                do: Map.put(att, "pollData", update_poll.(att["pollData"])),
                else: att
            end)

          Db.query(
            "UPDATE anticeil_community_messages SET attachments = $1::jsonb WHERE id = $2",
            [
              Jason.encode!(updated_atts),
              message_id
            ]
          )
        end

      _ ->
        :ok
    end

    if channel_id not in [nil, ""] do
      key = "colony_messages_#{channel_id}"

      case Kv.get(key, []) do
        msgs when is_list(msgs) and msgs != [] ->
          updated =
            Enum.map(msgs, fn message ->
              if is_map(message) and message["id"] == message_id do
                message
                |> Map.put("poll", update_poll.(message["poll"]))
                |> Map.put(
                  "attachments",
                  if(is_list(message["attachments"]),
                    do:
                      Enum.map(message["attachments"], fn att ->
                        if is_map(att) and att["type"] == "poll",
                          do: Map.put(att, "pollData", update_poll.(att["pollData"])),
                          else: att
                      end),
                    else: message["attachments"]
                  )
                )
              else
                message
              end
            end)

          Kv.set(key, updated)

        _ ->
          :ok
      end
    end

    json(conn, %{success: true, messageId: message_id, answerIds: answer_ids})
  end

  def edit_message(conn, %{"messageId" => message_id} = body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, caller_id, conn} ->
        content = body["content"]
        edited_at = Time.now_iso()

        if not is_binary(content) do
          conn |> put_status(400) |> json(%{message: "Konten pesan wajib berupa teks."})
        else
          max_chars =
            Plans.get_max_message_chars_for_plan(Plans.get_effective_user_plan(caller_id))

          if String.length(content) > max_chars do
            conn
            |> put_status(400)
            |> json(%{
              message: "Pesan terlalu panjang. Maksimal #{max_chars} karakter untuk paket Anda."
            })
          else
            do_edit_message(conn, caller_id, message_id, content, edited_at, body["channelId"])
          end
        end
    end
  end

  defp do_edit_message(conn, caller_id, message_id, content, edited_at, channel_id) do
    resolved_channel_id = channel_id |> to_string_or_empty()
    owner_sender_id = ""

    {resolved_channel_id, owner_sender_id} =
      case Db.query(
             "SELECT channel_id, sender_id FROM anticeil_community_messages WHERE id = $1 LIMIT 1",
             [
               message_id
             ]
           ) do
        {:ok, [row | _]} ->
          {
            if(resolved_channel_id == "",
              do: to_string(row["channel_id"] || ""),
              else: resolved_channel_id
            ),
            to_string(row["sender_id"] || "")
          }

        _ ->
          {resolved_channel_id, owner_sender_id}
      end

    owner_sender_id =
      if owner_sender_id == "" and resolved_channel_id != "" do
        case Kv.get("colony_messages_#{resolved_channel_id}", []) do
          msgs when is_list(msgs) ->
            case Enum.find(msgs, &(is_map(&1) and &1["id"] == message_id)) do
              %{"senderId" => sender_id} -> to_string(sender_id)
              _ -> ""
            end

          _ ->
            ""
        end
      else
        owner_sender_id
      end

    cond do
      owner_sender_id == "" ->
        conn |> put_status(404) |> json(%{message: "Pesan tidak ditemukan."})

      owner_sender_id != caller_id ->
        conn
        |> put_status(403)
        |> json(%{message: "Anda hanya dapat mengedit pesan milik sendiri."})

      true ->
        access =
          if resolved_channel_id != "",
            do: Messages.verify_channel_access(caller_id, resolved_channel_id),
            else: %{ok: true}

        if not access.ok do
          conn
          |> put_status(access[:status] || 403)
          |> json(%{error: access[:error], message: access[:message]})
        else
          safety_ctx = Safety.load_colony_safety_context(nil, resolved_channel_id)

          safety_block =
            if safety_ctx.hubId do
              hub_row = safety_ctx.hubRow
              owner_id = hub_row && (hub_row["owner_id"] || hub_row["ownerId"])

              sender_role =
                cond do
                  owner_id && to_string(owner_id) == caller_id ->
                    "owner"

                  true ->
                    case Db.query(
                           "SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
                           [safety_ctx.hubId, caller_id]
                         ) do
                      {:ok, [row | _]} -> to_string(row["role"] || "member")
                      _ -> "member"
                    end
                end

              principal = conn.assigns[:principal] || %{}

              case Automod.evaluate_colony_safety_content(safety_ctx.hubId, %{
                     hubId: safety_ctx.hubId,
                     channelId: resolved_channel_id,
                     senderId: caller_id,
                     senderName: principal["name"] || "Anggota",
                     senderRole: sender_role,
                     content: content
                   }) do
                %{allowed: false} = block -> block
                _ -> nil
              end
            end

          if safety_block do
            conn
            |> put_status(safety_block.status)
            |> json(%{
              error: safety_block.error,
              rule: safety_block[:rule],
              matchedKeyword: safety_block[:matchedKeyword],
              message: safety_block.message
            })
          else
            Db.query(
              "UPDATE anticeil_community_messages SET content = $1, updated_at = NOW() WHERE id = $2 AND sender_id = $3",
              [content, message_id, caller_id]
            )

            target_channel =
              if resolved_channel_id != "", do: resolved_channel_id, else: channel_id

            if target_channel not in [nil, ""] do
              key = "colony_messages_#{target_channel}"

              case Kv.get(key, []) do
                msgs when is_list(msgs) and msgs != [] ->
                  Kv.set(
                    key,
                    Enum.map(msgs, fn message ->
                      if is_map(message) and message["id"] == message_id,
                        do:
                          message |> Map.put("content", content) |> Map.put("editedAt", edited_at),
                        else: message
                    end)
                  )

                _ ->
                  :ok
              end
            end

            json(conn, %{success: true, id: message_id, content: content, editedAt: edited_at})
          end
        end
    end
  end

  def report(conn, %{"messageId" => message_id} = body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, reporter_id, conn} ->
        reason =
          String.slice(
            to_string(body["reason"] || "Pelanggaran pedoman komunitas / Trust & Safety"),
            0,
            500
          )

        channel_id = to_string_or_empty(body["channelId"])
        hub_id = to_string_or_empty(body["colonyId"] || body["hubId"])
        sender_id = to_string_or_empty(body["senderId"])
        sender_name = to_string_or_empty(body["senderName"])
        content_snapshot = to_string_or_empty(body["content"])

        {channel_id, sender_id, sender_name, content_snapshot} =
          case Db.query(
                 "SELECT channel_id, sender_id, sender_name, content FROM anticeil_community_messages WHERE id = $1 LIMIT 1",
                 [message_id]
               ) do
            {:ok, [row | _]} ->
              {
                if(channel_id == "", do: to_string(row["channel_id"]), else: channel_id),
                if(sender_id == "", do: to_string(row["sender_id"]), else: sender_id),
                if(sender_name == "", do: to_string(row["sender_name"]), else: sender_name),
                if(content_snapshot == "", do: to_string(row["content"]), else: content_snapshot)
              }

            _ ->
              {channel_id, sender_id, sender_name, content_snapshot}
          end

        hub_id =
          if hub_id == "" and channel_id != "" do
            case Safety.load_colony_safety_context(nil, channel_id) do
              %{hubId: resolved} -> resolved || ""
            end
          else
            hub_id
          end

        reporter_profile = Users.get_db_user_profile(reporter_id)
        principal = conn.assigns[:principal] || %{}

        reporter_name =
          (reporter_profile && reporter_profile.name) || principal["name"] || body["reporterName"] ||
            reporter_id

        report_item = %{
          id: "rep_#{System.system_time(:millisecond)}_#{random_suffix()}",
          messageId: message_id,
          channelId: channel_id,
          hubId: if(hub_id == "", do: "dm", else: hub_id),
          reporterId: reporter_id,
          reporterName: reporter_name,
          senderId: sender_id,
          senderName:
            if(sender_name == "",
              do: if(sender_id == "", do: "Pengirim", else: sender_id),
              else: sender_name
            ),
          reason: reason,
          contentSnapshot: String.slice(content_snapshot, 0, 1000),
          status: "open",
          createdAt: Time.now_iso()
        }

        existing = Kv.get("trust_safety_reports", [])
        existing = if is_list(existing), do: existing, else: []
        Kv.set("trust_safety_reports", Enum.take([report_item | existing], 500))

        if hub_id not in ["", "dm", "anticeil"] do
          Audit.record_colony_audit_log(%{
            hubId: hub_id,
            action: "MESSAGE_REPORTED",
            actorId: reporter_id,
            actorName: reporter_name,
            targetId: message_id,
            targetName: if(sender_name == "", do: message_id, else: sender_name),
            details: %{
              "channelId" => channel_id,
              "senderId" => sender_id,
              "reason" => reason,
              "contentPreview" => String.slice(content_snapshot, 0, 200)
            }
          })
        end

        json(conn, %{success: true, report: report_item})
    end
  end

  def list_reports(conn, %{"hubId" => hub_id}) do
    with_permission(conn, hub_id, "manage_messages", [require_2fa: false], fn _caller_id, conn ->
      reports = Kv.get("trust_safety_reports", [])
      reports = if is_list(reports), do: reports, else: []
      json(conn, Enum.filter(reports, &(is_map(&1) and get_field(&1, :hubId) == hub_id)))
    end)
  end

  def resolve_report(conn, %{"hubId" => hub_id, "reportId" => report_id} = body) do
    with_permission(conn, hub_id, "manage_messages", [require_2fa: true], fn caller_id, conn ->
      next_status = if body["status"] == "dismissed", do: "dismissed", else: "resolved"
      should_delete = body["deleteMessage"] == true
      reports = Kv.get("trust_safety_reports", [])
      reports = if is_list(reports), do: reports, else: []

      index =
        Enum.find_index(
          reports,
          &(is_map(&1) and get_field(&1, :id) == report_id and get_field(&1, :hubId) == hub_id)
        )

      if is_nil(index) do
        conn
        |> put_status(404)
        |> json(%{error: "REPORT_NOT_FOUND", message: "Laporan tidak ditemukan."})
      else
        target = Enum.at(reports, index)
        message_id = get_field(target, :messageId)
        channel_id = get_field(target, :channelId)

        if should_delete and message_id not in [nil, ""] do
          Db.query("DELETE FROM anticeil_community_messages WHERE id = $1", [message_id])

          if channel_id not in [nil, ""] do
            key = "colony_messages_#{channel_id}"

            case Kv.get(key, []) do
              msgs when is_list(msgs) ->
                Kv.set(key, Enum.reject(msgs, &(is_map(&1) and &1["id"] == message_id)))

              _ ->
                :ok
            end
          end
        end

        actor_profile = Users.get_db_user_profile(caller_id)
        principal = conn.assigns[:principal] || %{}
        actor_name = (actor_profile && actor_profile.name) || principal["name"] || caller_id

        updated =
          target
          |> Map.put("status", next_status)
          |> Map.put("resolvedBy", caller_id)
          |> Map.put("resolvedByName", actor_name)
          |> Map.put("resolvedAt", Time.now_iso())
          |> Map.put("deletedMessage", should_delete)

        next_reports = List.replace_at(reports, index, updated)
        Kv.set("trust_safety_reports", next_reports)

        Audit.record_colony_audit_log(%{
          hubId: hub_id,
          action: "REPORT_RESOLVED",
          actorId: caller_id,
          actorName: actor_name,
          targetId: message_id,
          targetName: get_field(target, :senderName) || message_id,
          details: %{
            "reportId" => report_id,
            "status" => next_status,
            "deletedMessage" => should_delete
          }
        })

        json(conn, %{success: true, report: updated})
      end
    end)
  end

  defp with_permission(conn, hub_id, permission, opts, fun) do
    caller_id = principal_user_id(conn.assigns[:principal])

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, permission,
           require_2fa_check: Keyword.fetch!(opts, :require_2fa)
         ) do
      {:error, error} ->
        conn |> put_status(error.status) |> json(%{error: error.error, message: error.message})

      {:ok, %{callerId: caller_id}} ->
        fun.(caller_id, conn)
    end
  end

  defp get_field(map, key) when is_map(map) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> nil
    end
  end

  defp get_field(_, _), do: nil

  defp to_string_or_empty(nil), do: ""
  defp to_string_or_empty(value), do: to_string(value)

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
