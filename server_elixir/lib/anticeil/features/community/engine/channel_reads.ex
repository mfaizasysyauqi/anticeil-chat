defmodule Anticeil.Features.Community.Engine.ChannelReads do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Engine.{Bootstrap, KvParity}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Realtime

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

      Realtime.emit_global("COMMUNITY_CHANNEL_READ", %{
        "userId" => caller_id,
        "channelId" => channel_id,
        "readAt" => Anticeil.Core.Time.now_iso()
      })

      {:ok, %{success: true, channelId: channel_id, userId: caller_id}}
    end
  end
end
