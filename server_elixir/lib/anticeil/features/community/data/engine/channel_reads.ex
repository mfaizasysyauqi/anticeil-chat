defmodule Anticeil.Features.Community.Engine.ChannelReads do
  alias Anticeil.Core.{Db, Kv}
  alias Anticeil.Features.Community.Engine.{Bootstrap, KvParity}
  alias Anticeil.Features.Community.Runtime.State

  def mark_channel_read(caller_id, channel_id) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED", message: "Autentikasi diperlukan."}}
    else
      Db.query(
        """
        INSERT INTO anticeil_community_channel_reads (user_id, channel_id, last_read_at)
        VALUES ($1, $2, NOW())
        ON CONFLICT (user_id, channel_id)
        DO UPDATE SET last_read_at = NOW()
        """,
        [caller_id, channel_id]
      )

      State.update(:memory_channel_reads, fn existing ->
        existing = if is_map(existing), do: existing, else: %{}
        Map.put(existing, "#{caller_id}_#{channel_id}", System.system_time(:millisecond))
      end)

      KvParity.persist_core_store_kv("channel_reads", State.get(:memory_channel_reads))

      mark_channel_notifications_read(caller_id, channel_id)

      Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_CHANNEL_READ", %{
        "userId" => caller_id,
        "channelId" => channel_id,
        "readAt" => Anticeil.Core.Time.now_iso()
      })

      {:ok, %{success: true, channelId: channel_id, userId: caller_id}}
    end
  end

  defp mark_channel_notifications_read(caller_id, channel_id) do
    result =
      Db.query(
        """
        UPDATE anticeil_notifications
        SET is_read = TRUE
        WHERE user_id = $1 AND channel_id = $2 AND is_read = FALSE
        RETURNING id
        """,
        [caller_id, channel_id]
      )

    case result do
      {:ok, []} -> :ok
      _ -> sync_notification_kv(caller_id, channel_id)
    end
  end

  defp sync_notification_kv(caller_id, channel_id) do
    key = "community_notifications_#{caller_id}"
    notifications = Kv.get(key, [])

    if is_list(notifications) do
      Kv.set(
        key,
        Enum.map(notifications, fn notification ->
          if is_map(notification) and notification["channelId"] == channel_id do
            Map.put(notification, "isRead", true)
          else
            notification
          end
        end)
      )
    end
  end
end
