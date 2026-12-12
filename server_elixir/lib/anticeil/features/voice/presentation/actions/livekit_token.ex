defmodule Anticeil.Features.Voice.Presentation.Actions.LivekitToken do
  alias Anticeil.Features.Voice.Presentation.Actions.Support

  def livekit_token(conn, %{"channelId" => channel_id} = body) do
    Support.with_user(conn, fn caller_id, conn ->
      if not Anticeil.Features.Voice.Livekit.is_configured?() do
        Phoenix.Controller.json(conn, %{configured: false, url: "", token: "", roomName: ""})
      else
        access =
          Anticeil.Features.Community.Moderation.Messages.verify_channel_access(
            caller_id,
            channel_id, allow_public_anticeil: false)

        if not access.ok do
          conn
          |> Plug.Conn.put_status(access[:status] || 403)
          |> Phoenix.Controller.json(%{
            ok: false,
            error: access[:error] || "CHANNEL_ACCESS_DENIED",
            message: access[:message] || "Anda tidak memiliki akses ke saluran suara ini."
          })
        else
          active_timeout =
            if access[:hubId],
              do:
                Anticeil.Features.Community.Moderation.Members.get_active_member_timeout(
                  access.hubId,
                  caller_id
                )

          user_name =
            (body["userName"] || "Anticeil Member") |> to_string() |> String.slice(0, 64)

          is_stage_audience = body["channelType"] == "stage" and body["isSpeaker"] == false
          room_name = "colony_#{channel_id}"

          token =
            Anticeil.Features.Voice.Livekit.create_room_token(
              roomName: room_name,
              identity: caller_id,
              name: user_name,
              metadata:
                Jason.encode!(%{
                  userId: caller_id,
                  userName: user_name,
                  userAvatar: body["userAvatar"]
                }),
              canPublish: not is_stage_audience and active_timeout == nil
            )

          e2ee_key =
            :crypto.mac(
              :hmac,
              :sha256,
              Anticeil.Config.Env.jwt_secret(),
              "dave_room_#{room_name}"
            )
            |> Base.url_encode64(padding: false)

          Phoenix.Controller.json(conn, %{
            configured: true,
            url: Anticeil.Features.Voice.Livekit.get_public_url(),
            token: token,
            roomName: room_name,
            timedOutUntil: (active_timeout && active_timeout[:until]) || nil,
            e2eeProtocol: "DAVE-AES-GCM",
            e2eeKey: e2ee_key
          })
        end
      end
    end)
  end
end
