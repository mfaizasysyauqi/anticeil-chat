defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityMessages.PollActions do
  import AnticeilWeb.Helpers
  import Anticeil.Features.Community.Presentation.Controllers.CommunityMessages.Support

  alias Anticeil.Core.Db
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Community.Moderation.Messages

  use AnticeilWeb, :controller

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
end
