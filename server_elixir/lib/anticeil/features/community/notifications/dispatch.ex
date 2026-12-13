defmodule Anticeil.Features.Community.Notifications.Dispatch do
  alias Anticeil.Core.{Db, Kv, Time}
  alias Anticeil.Core.Events.EventBus
  alias Anticeil.Features.Community.Notifications.Preferences

  def dispatch_user_notifications(params) do
    actor_id = params[:actorId]

    unique_recipients =
      (params[:recipientIds] || [])
      |> Enum.map(&valid_id/1)
      |> Enum.reject(&anon_id?/1)
      |> Enum.reject(&(&1 == actor_id))
      |> Enum.uniq()

    if unique_recipients == [] do
      []
    else
      created_at = Time.now_iso()
      respect_preferences = Map.get(params, :respectPreferences, true)

      Enum.flat_map(unique_recipients, fn target_user_id ->
        type = params[:type] || "mention"

        allowed =
          if respect_preferences do
            Preferences.should_deliver_notification(%{
              targetUserId: target_user_id,
              type: type,
              channelId: params[:channelId],
              colonyId: params[:colonyId],
              isMention: Map.get(params, :isMention, type == "mention"),
              isEveryone: Map.get(params, :isEveryone, false),
              isRoleMention: Map.get(params, :isRoleMention, false),
              messageOwnerId: params[:messageOwnerId]
            })
          else
            true
          end

        if allowed do
          id = "notif_#{System.system_time(:millisecond)}_#{random_hex(3)}"

          record =
            %{
              "id" => id,
              "actorId" => actor_id,
              "actorName" => params[:actorName] || "Anggota",
              "actorAvatar" => params[:actorAvatar],
              "type" => type,
              "title" => params[:title],
              "summary" => params[:summary],
              "channelId" => params[:channelId],
              "channelName" => params[:channelName] || "general",
              "colonyId" => params[:colonyId],
              "hubId" => params[:colonyId],
              "hubName" => params[:hubName] || nil,
              "messageId" => params[:messageId] || nil,
              "isRead" => false,
              "createdAt" => created_at,
              "targetUserId" => target_user_id,
              "targetUserIds" => [target_user_id]
            }
            |> then(fn map ->
              if params[:actorUsername],
                do: Map.put(map, "actorUsername", params[:actorUsername]),
                else: map
            end)

          insert_notification(record, target_user_id, created_at)
          sync_kv(target_user_id, record)

          EventBus.publish("notifications:created", %{
            "userId" => target_user_id,
            "notificationId" => id,
            "type" => type,
            "channelId" => record["channelId"],
            "colonyId" => record["colonyId"]
          })

          [record]
        else
          []
        end
      end)
    end
  end

  defp insert_notification(record, target_user_id, created_at) do
    Db.query(
      """
      INSERT INTO anticeil_notifications
        (id, user_id, actor_id, actor_name, actor_avatar, type, title, summary, channel_id, channel_name, hub_id, hub_name, message_id, target_user_ids, is_read, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, FALSE, $15)
      """,
      [
        record["id"],
        target_user_id,
        record["actorId"],
        record["actorName"],
        record["actorAvatar"],
        record["type"],
        record["title"],
        record["summary"],
        record["channelId"],
        record["channelName"],
        record["colonyId"],
        record["hubName"],
        record["messageId"],
        Jason.encode!([target_user_id]),
        Time.parse_ms(created_at) |> DateTime.from_unix!(:millisecond)
      ]
    )
  end

  defp sync_kv(target_user_id, record) do
    key = "community_notifications_#{target_user_id}"
    existing = Kv.get(key, [])
    existing = if is_list(existing), do: existing, else: []
    Kv.set(key, Enum.take([record | existing], 100))
  end

  defp valid_id(value), do: value |> to_string() |> String.trim()

  defp anon_id?(value), do: value in ["", "default-user", "all", "anon-user"]

  defp random_hex(bytes), do: :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)
end
