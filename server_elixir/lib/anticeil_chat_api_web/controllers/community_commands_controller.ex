defmodule AnticeilChatApiWeb.CommunityCommandsController do
  use AnticeilChatApiWeb, :controller

  import AnticeilChatApiWeb.Helpers

  alias AnticeilChatApi.Core.{Kv, Users}
  alias AnticeilChatApi.Features.Community.Audit
  alias AnticeilChatApi.Features.Community.Moderation.{Messages, Permissions}
  alias AnticeilChatApi.Features.Community.Notifications.Dispatch

  def slash_command(conn, body) do
    with_user(conn, fn caller_id, conn ->
      command = body["command"] |> to_string() |> String.trim()
      channel_id = body["channelId"] |> to_string()
      colony_id = if body["colonyId"], do: to_string(body["colonyId"]), else: nil

      if not String.starts_with?(command, "/") do
        conn |> put_status(400) |> json(%{message: "Format perintah slash tidak valid"})
      else
        access_error =
          if channel_id != "" do
            access = Messages.verify_channel_access(caller_id, channel_id)

            if access.ok do
              nil
            else
              conn
              |> put_status(access[:status] || 403)
              |> json(%{error: access[:error], message: access[:message]})
            end
          end

        case access_error do
          %Plug.Conn{} = conn ->
            conn

          _ ->
            execute_command(conn, caller_id, command, channel_id, colony_id, body)
        end
      end
    end)
  end

  defp execute_command(conn, caller_id, command, channel_id, colony_id, body) do
    [cmd_word | rest_args] =
      command |> String.slice(1..-1//1) |> String.trim() |> String.split(~r/\s+/)

    cmd = String.downcase(cmd_word || "")
    arg_text = Enum.join(rest_args, " ")

    caller_profile = Users.get_db_user_profile(caller_id)
    caller_kv = Kv.get("user_profile_kv_#{caller_id}", nil)

    caller_name =
      (caller_profile && caller_profile.name) || (is_map(caller_kv) && caller_kv["displayName"]) ||
        "Moderator"

    cond do
      cmd in ["warn", "carl-bot"] ->
        if colony_id in [nil, "", "anticeil"] do
          conn
          |> put_status(403)
          |> json(%{
            error: "FORBIDDEN",
            message: "Perintah moderasi hanya tersedia di dalam Colony yang Anda kelola."
          })
        else
          case Permissions.assert_colony_moderation_permission(
                 colony_id,
                 caller_id,
                 "kick_members",
                 target_user_id:
                   if(body["targetUserId"], do: to_string(body["targetUserId"]), else: nil)
               ) do
            {:error, error} ->
              conn
              |> put_status(error.status)
              |> json(%{error: error.error, message: error.message})

            {:ok, _} ->
              target_token = List.first(rest_args) || "@anggota"

              reason =
                rest_args
                |> Enum.drop(1)
                |> Enum.join(" ")
                |> then(&if(&1 == "", do: "Peringatan moderator", else: &1))

              Audit.record_colony_audit_log(%{
                hubId: colony_id,
                action: "MODERATOR_WARN",
                actorId: caller_id,
                actorName: caller_name,
                targetName: target_token,
                details: %{"reason" => reason, "channelId" => channel_id}
              })

              if body["targetUserId"] do
                Dispatch.dispatch_user_notifications(%{
                  recipientIds: [to_string(body["targetUserId"])],
                  actorId: caller_id,
                  actorName: caller_name,
                  type: "system",
                  title: "Peringatan Moderator",
                  summary: "#{caller_name} memberikan peringatan: \"#{reason}\"",
                  channelId: channel_id,
                  colonyId: colony_id
                })
              end

              json(conn, %{
                executed: true,
                command: cmd,
                replyContent: "⚠️ Peringatan tercatat untuk **#{target_token}**: #{reason}"
              })
          end
        end

      cmd in ["play", "sound"] ->
        sound_name = if arg_text == "", do: "Sound Effect", else: arg_text

        json(conn, %{
          executed: true,
          command: cmd,
          replyContent: "🔊 Memutar suara **\"#{sound_name}\"** di saluran aktif."
        })

      true ->
        conn
        |> put_status(404)
        |> json(%{error: "UNKNOWN_COMMAND", message: "Perintah /#{cmd} tidak dikenal."})
    end
  end

  def soundboard(conn, %{"channelId" => channel_id} = body) do
    with_user(conn, fn user_id, conn ->
      access = Messages.verify_channel_access(user_id, channel_id)

      if not access.ok do
        conn
        |> put_status(access[:status] || 403)
        |> json(%{error: access[:error], message: access[:message]})
      else
        payload = %{
          "channelId" => channel_id,
          "hubId" => access[:hubId] || body["hubId"] || nil,
          "soundId" => body["soundId"] || "sb_#{System.system_time(:millisecond)}",
          "name" => body["name"] || "Sound",
          "emoji" => body["emoji"] || "🔉",
          "soundType" => body["soundType"] || "ding",
          "url" => body["url"] || nil,
          "volume" => if(is_number(body["volume"]), do: body["volume"], else: 0.85),
          "playedBy" => user_id,
          "playedAt" => AnticeilChatApi.Core.Time.now_iso()
        }

        json(conn, Map.put(payload, "success", true))
      end
    end)
  end

  defp with_user(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end
end
