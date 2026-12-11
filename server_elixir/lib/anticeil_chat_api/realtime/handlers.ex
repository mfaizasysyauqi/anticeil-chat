defmodule AnticeilChatApi.Realtime.Handlers do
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
