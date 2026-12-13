defmodule Anticeil.Features.Community.CreatorIntegration.Live do
  alias Anticeil.Features.Community.CreatorIntegration.Store

  def announce_creator_live_test(hub_id, provider, body \\ %{}, actor_name \\ nil) do
    all_integrations = Store.get_hub_integrations_record(hub_id)
    config = all_integrations[provider]

    if not is_map(config) or config["connected"] != true do
      label = if provider == "twitch", do: "Twitch", else: "YouTube"
      {:error, 400, "Integrasi #{label} belum terhubung."}
    else
      target_channel_id = body["channelId"] || config["notificationChannelId"]

      if target_channel_id in [nil, ""] do
        {:error, 400,
         "Pilih saluran notifikasi terlebih dahulu sebelum mengirim uji pengumuman live."}
      else
        creator_label =
          config["displayTitle"] || config["accountName"] || config["channelName"] || provider

        stream_url =
          body["streamUrl"] || config["channelUrl"] ||
            if(provider == "twitch",
              do: "https://twitch.tv/#{config["accountName"]}",
              else: "https://youtube.com"
            )

        title =
          body["title"]
          |> to_string()
          |> String.trim()
          |> then(fn
            "" ->
              if provider == "twitch",
                do: "#{creator_label} sedang LIVE di Twitch!",
                else: "#{creator_label} merilis siaran / video baru di YouTube!"

            value ->
              value
          end)

        provider_label = if provider == "twitch", do: "Twitch Creator", else: "YouTube Creator"

        attachments = [
          %{
            "type" => "embed",
            "title" => title,
            "url" => stream_url,
            "description" =>
              "Notifikasi otomatis dari integrasi #{provider_label} - #{stream_url}",
            "color" => if(provider == "twitch", do: "#9146ff", else: "#ef4444")
          }
        ]

        live_message = %{
          "id" => "msg-live-#{System.system_time(:millisecond)}-#{random_hex(3)}",
          "channelId" => target_channel_id,
          "senderId" => "bot-#{provider}",
          "senderName" => if(provider == "twitch", do: "Twitch Live", else: "YouTube Creator"),
          "senderEmail" => "#{provider}@anticeil.internal",
          "senderAvatar" => config["avatarUrl"] || nil,
          "senderRole" => "bot",
          "content" => "**#{title}**\nTonton sekarang: #{stream_url}",
          "createdAt" => Anticeil.Core.Time.now_iso(),
          "attachments" => attachments,
          "reactions" => %{},
          "replyTo" => nil
        }

        Anticeil.Core.Db.query(
          """
          INSERT INTO anticeil_community_messages
            (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, reply_to)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          """,
          [
            live_message["id"],
            live_message["channelId"],
            live_message["senderId"],
            live_message["senderName"],
            live_message["senderEmail"],
            live_message["senderAvatar"],
            live_message["senderRole"],
            live_message["content"],
            Jason.encode!(live_message["attachments"]),
            Jason.encode!(live_message["reactions"]),
            Anticeil.Core.Time.parse_ms(live_message["createdAt"])
            |> DateTime.from_unix!(:millisecond),
            nil
          ]
        )

        Anticeil.Features.Community.Runtime.State.update(:memory_messages, fn existing ->
          existing = if is_map(existing), do: existing, else: %{}
          Map.update(existing, target_channel_id, [live_message], &(&1 ++ [live_message]))
        end)

        Anticeil.Realtime.emit_global("COMMUNITY_CHAT_MESSAGE", live_message)

        Anticeil.Features.Community.Crosspost.deliver_followed_channel_crossposts(%{
          sourceChannelId: target_channel_id,
          sourceMessage: live_message
        })

        Anticeil.Features.Community.Audit.record_colony_audit_log(%{
          hubId: hub_id,
          action: "CREATOR_LIVE_TEST_SENT",
          actorName: actor_name || "Admin",
          targetName: creator_label,
          details: %{"provider" => provider, "channelId" => target_channel_id}
        })

        {:ok, live_message}
      end
    end
  end

  def disconnect_creator_integration(hub_id, provider, actor_name \\ nil) do
    all_integrations = Store.get_hub_integrations_record(hub_id)
    next_all = Map.delete(all_integrations, provider)
    Store.persist_hub_integrations_record(hub_id, next_all)

    Anticeil.Features.Community.Audit.record_colony_audit_log(%{
      hubId: hub_id,
      action: "CREATOR_INTEGRATION_DISCONNECTED",
      actorName: actor_name || "Admin",
      targetName: provider,
      details: %{"provider" => provider}
    })

    {:ok, %{provider: provider, integrations: next_all}}
  end

  def random_hex(bytes), do: :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)
end
