defmodule AnticeilChatApi.Realtime do
  alias AnticeilChatApi.Realtime.Sessions

  def broadcast(room, event, payload) do
    Phoenix.PubSub.broadcast(
      AnticeilChatApi.PubSub,
      "realtime:room:#{room}",
      {:realtime_event, event, payload}
    )
  end

  def broadcast_from(sender_sid, room, event, payload) do
    Phoenix.PubSub.broadcast(
      AnticeilChatApi.PubSub,
      "realtime:room:#{room}",
      {:realtime_event_from, sender_sid, event, payload}
    )
  end

  def send_to_socket(socket_id, event, payload) do
    case Sessions.lookup(socket_id) do
      nil ->
        :ok

      pid ->
        AnticeilChatApi.Realtime.Session.send_packet(pid, "42" <> Jason.encode!([event, payload]))
    end
  end

  def emit_to_user(user_id, event, payload), do: broadcast("user:#{user_id}", event, payload)

  def emit_to_project(project_id, event, payload),
    do: broadcast("project:#{project_id}", event, payload)

  def emit_to_platform(platform_id, event, payload),
    do: broadcast("platform:#{platform_id}", event, payload)

  def emit_global(event, payload) do
    Phoenix.PubSub.broadcast(
      AnticeilChatApi.PubSub,
      "realtime:global",
      {:realtime_event, event, payload}
    )
  end

  def session_count do
    Registry.count(AnticeilChatApi.Realtime.Registry)
  end

  def lookup_session(sid), do: Sessions.lookup(sid)
end
