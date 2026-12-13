defmodule Anticeil.Features.Community.Engine.MessageCreate.Notify do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Engine.Users
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Notifications.Dispatch

  def dispatch_message_notifications(message, channel_id, hub_id, hub_name, channel_name) do
    reply_to = message["replyTo"]

    if is_map(reply_to) and reply_to["senderId"] not in [nil, "", message["senderId"]] do
      Dispatch.dispatch_user_notifications(%{
        recipientIds: [reply_to["senderId"]],
        actorId: message["senderId"],
        actorName: message["senderName"],
        actorAvatar: message["senderAvatar"],
        type: "reply",
        title: "Balasan di ##{channel_name}",
        summary:
          "#{message["senderName"]} membalas: \"#{String.slice(message["content"] || "[Lampiran]", 0, 80)}\"",
        channelId: channel_id,
        channelName: channel_name,
        colonyId: if(hub_id in [nil, "anticeil"], do: nil, else: hub_id),
        hubName: hub_name,
        messageId: message["id"],
        isMention: false
      })
    end

    is_dm =
      String.starts_with?(channel_id, "dm-") or String.starts_with?(channel_id, "dm_") or
        String.starts_with?(channel_id, "gdm-")

    if not is_dm and hub_id not in [nil, "", "anticeil"] and message["senderId"] != "system" do
      member_ids =
        case Db.query(
               "SELECT user_id FROM anticeil_community_members WHERE hub_id = $1 LIMIT 200",
               [hub_id]
             ) do
          {:ok, rows} -> Enum.map(rows, &to_string(&1["user_id"]))
          _ -> []
        end

      memory_members =
        case State.get(:memory_hub_members) do
          %{} = map -> map |> Map.get(hub_id, %{}) |> Map.keys()
          _ -> []
        end

      member_list =
        (member_ids ++ memory_members)
        |> Enum.reject(&(&1 in ["", "default-user", message["senderId"]]))
        |> Enum.uniq()

      lower_text = String.downcase(message["content"] || "")

      is_everyone =
        String.contains?(lower_text, "@everyone") or String.contains?(lower_text, "@here")

      mention_tokens =
        Regex.scan(~r/@([a-z0-9_.-]{2,32})/, lower_text) |> Enum.map(fn [_, token] -> token end)

      {mentions, others} =
        Enum.split_with(member_list, fn uid ->
          if is_everyone do
            true
          else
            if mention_tokens == [] do
              false
            else
              profile = Users.get_profile(uid)
              username = String.downcase(to_string(profile["username"] || ""))

              email_prefix =
                profile["email"] &&
                  profile["email"] |> String.split("@") |> List.first() |> String.downcase()

              display =
                String.downcase(to_string(profile["name"] || "")) |> String.replace(~r/\s+/, "")

              (username != "" and username in mention_tokens) or
                (email_prefix not in [nil, ""] and email_prefix in mention_tokens) or
                (display != "" and display in mention_tokens)
            end
          end
        end)

      if mentions != [] do
        Dispatch.dispatch_user_notifications(%{
          recipientIds: mentions,
          actorId: message["senderId"],
          actorName: message["senderName"],
          actorAvatar: message["senderAvatar"],
          type: "mention",
          title: "Sebutan di ##{channel_name} (#{hub_name})",
          summary:
            "#{message["senderName"]}: \"#{String.slice(message["content"] || "[Lampiran]", 0, 90)}\"",
          channelId: channel_id,
          channelName: channel_name,
          colonyId: hub_id,
          hubName: hub_name,
          messageId: message["id"],
          isMention: true,
          isEveryone: is_everyone
        })
      end

      if others != [] do
        Dispatch.dispatch_user_notifications(%{
          recipientIds: others,
          actorId: message["senderId"],
          actorName: message["senderName"],
          actorAvatar: message["senderAvatar"],
          type: "message",
          title: "Pesan baru di ##{channel_name} (#{hub_name})",
          summary:
            "#{message["senderName"]}: \"#{String.slice(message["content"] || "[Lampiran]", 0, 90)}\"",
          channelId: channel_id,
          channelName: channel_name,
          colonyId: hub_id,
          hubName: hub_name,
          messageId: message["id"],
          isMention: false
        })
      end
    end
  end
end
