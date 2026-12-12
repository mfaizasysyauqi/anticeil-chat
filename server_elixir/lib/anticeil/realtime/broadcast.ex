defmodule Anticeil.Realtime.Broadcast do
  @moduledoc """
  Primitif broadcast realtime di atas PubSub tanpa ketergantungan pada Session,
  sehingga runtime stateful dapat memancarkan event tanpa membuat siklus.
  """

  @pubsub Anticeil.PubSub

  def broadcast(room, event, payload) do
    Phoenix.PubSub.broadcast(@pubsub, "realtime:room:#{room}", {:realtime_event, event, payload})
  end

  def broadcast_from(sender_sid, room, event, payload) do
    Phoenix.PubSub.broadcast(
      @pubsub,
      "realtime:room:#{room}",
      {:realtime_event_from, sender_sid, event, payload}
    )
  end

  def emit_global(event, payload), do: broadcast("global", event, payload)

  def emit_to_socket(socket_id, event, payload),
    do: broadcast("socket:#{socket_id}", event, payload)

  def emit_to_user(user_id, event, payload), do: broadcast("user:#{user_id}", event, payload)

  def emit_to_project(project_id, event, payload),
    do: broadcast("project:#{project_id}", event, payload)

  def emit_to_platform(platform_id, event, payload),
    do: broadcast("platform:#{platform_id}", event, payload)
end
