defmodule AnticeilChatApi.Features.Community.Engine.Scheduler do
  use GenServer

  alias AnticeilChatApi.Core.{Db, Time}
  alias AnticeilChatApi.Realtime

  @interval 15_000

  def start_link(opts \\ []), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)

  def tick, do: GenServer.call(__MODULE__, :tick, 30_000)

  @impl true
  def init(_opts) do
    schedule_next()
    {:ok, %{}}
  end

  @impl true
  def handle_call(:tick, _from, state) do
    result = dispatch_due_events()
    {:reply, result, state}
  end

  @impl true
  def handle_info(:tick, state) do
    dispatch_due_events()
    schedule_next()
    {:noreply, state}
  end

  def dispatch_due_events do
    now_iso = Time.to_js_iso(DateTime.utc_now())

    due_events =
      case Db.query(
             "SELECT * FROM anticeil_calendar_events WHERE status = 'scheduled' AND start_time <= $1 ORDER BY start_time ASC LIMIT 10",
             [DateTime.utc_now()]
           ) do
        {:ok, rows} -> rows
        _ -> []
      end

    dispatched =
      Enum.reduce(due_events, 0, fn ev, acc ->
        channel_id = ev["channel_id"]

        if channel_id in [nil, ""] do
          Db.query("UPDATE anticeil_calendar_events SET status = 'cancelled' WHERE id = $1", [
            ev["id"]
          ])

          acc
        else
          msg_id = "msg-sched-#{System.system_time(:millisecond)}-#{random_suffix()}"
          sender_id = ev["user_id"] || "system-scheduler"
          content = ev["description"] || ev["title"]
          now = DateTime.utc_now()

          Db.query(
            """
            INSERT INTO anticeil_community_messages
              (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            """,
            [
              msg_id,
              channel_id,
              sender_id,
              "Jadwal Pesan (Scheduler)",
              "scheduler@anticeil.com",
              nil,
              "bot",
              content,
              "[]",
              "{}",
              now,
              now
            ]
          )

          Db.query("UPDATE anticeil_calendar_events SET status = 'sent' WHERE id = $1", [ev["id"]])

          sched_msg = %{
            "id" => msg_id,
            "channelId" => channel_id,
            "senderId" => sender_id,
            "senderName" => "Jadwal Pesan (Scheduler)",
            "senderEmail" => "scheduler@anticeil.com",
            "senderAvatar" => nil,
            "senderRole" => "bot",
            "content" => content,
            "createdAt" => Time.to_js_iso(now),
            "attachments" => [],
            "reactions" => %{},
            "replyTo" => nil,
            "isPinned" => false,
            "pinnedAt" => nil,
            "pinnedBy" => nil
          }

          AnticeilChatApi.Features.Community.Engine.State.update(:memory_messages, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}
            Map.update(existing, channel_id, [sched_msg], &(&1 ++ [sched_msg]))
          end)

          Realtime.emit_global("COMMUNITY_CHAT_MESSAGE", sched_msg)
          acc + 1
        end
      end)

    _ = now_iso
    dispatched
  rescue
    _ -> 0
  end

  defp schedule_next, do: Process.send_after(self(), :tick, @interval)

  defp random_suffix do
    :crypto.strong_rand_bytes(2) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
