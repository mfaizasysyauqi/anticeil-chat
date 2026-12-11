defmodule AnticeilChatApi.Realtime.Handlers do
  alias AnticeilChatApi.Features.Community.Engine.CallActivities

  def handle_event("COMMUNITY_CALL_ACTIVITY_EVENT", data, state) do
    user_id = if is_map(state.user), do: state.user["id"] || state.user["sub"], else: nil

    replies =
      CallActivities.dispatch(
        if(is_map(data), do: data, else: %{}),
        %{sid: state.sid, user_id: user_id}
      )

    {state, replies}
  end

  def handle_event(event, data, state) do
    case event do
      "echo" ->
        {state, [{"echo:reply", data}]}

      "COMMUNITY_PING" ->
        {state, [{"COMMUNITY_PONG", %{"timestamp" => AnticeilChatApi.Core.Time.now_iso()}}]}

      "AUTH_REFRESH" ->
        {state, [{"AUTH_REFRESH_ACK", %{"ok" => true}}]}

      _ ->
        {state, []}
    end
  end
end
