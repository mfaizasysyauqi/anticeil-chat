defmodule Anticeil.Realtime do
  alias Anticeil.Realtime.Sessions

  defdelegate broadcast(room, event, payload), to: Anticeil.Realtime.Broadcast

  defdelegate broadcast_from(sender_sid, room, event, payload), to: Anticeil.Realtime.Broadcast

  def send_to_socket(socket_id, event, payload) do
    case Sessions.lookup(socket_id) do
      nil ->
        :ok

      pid ->
        Anticeil.Features.Realtime.Runtime.Session.send_packet(
          pid,
          "42" <> Jason.encode!([event, payload])
        )
    end
  end

  def emit_to_user(user_id, event, payload), do: broadcast("user:#{user_id}", event, payload)

  def emit_to_project(project_id, event, payload),
    do: broadcast("project:#{project_id}", event, payload)

  def emit_to_platform(platform_id, event, payload),
    do: broadcast("platform:#{platform_id}", event, payload)

  defdelegate emit_global(event, payload), to: Anticeil.Realtime.Broadcast

  def session_count do
    Registry.count(Anticeil.Realtime.Registry)
  end

  def lookup_session(sid), do: Sessions.lookup(sid)
end
