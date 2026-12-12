defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityMessages.EditActions do
  import AnticeilWeb.Helpers
  import Anticeil.Features.Community.Presentation.Controllers.CommunityMessages.Support

  alias Anticeil.Core.Db
  alias Anticeil.Core.Kv
  alias Anticeil.Core.Time
  alias Anticeil.Features.Billing.Plans
  alias Anticeil.Features.Community.Automod
  alias Anticeil.Features.Community.Moderation.Messages
  alias Anticeil.Features.Community.Moderation.Safety

  use AnticeilWeb, :controller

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
end
