defmodule AnticeilChatApiWeb.CopilotWebsocketTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Copilot.Websocket

  test "copilot websocket protocol handles init, session and audio turns" do
    user = sign_up("copilot-ws@example.com")

    assert {:push, init_frame, state} = Websocket.init(%{user_id: user["id"]})
    assert [connected] = messages(init_frame)
    assert connected["type"] == "connected"
    assert connected["planTier"] == "free"

    {:push, frames, state} =
      Websocket.handle_in(
        {Jason.encode!(%{
           "type" => "session_init",
           "mode" => "warm_up",
           "deviceHash" => "dev-ws"
         }), opcode: :text},
        state
      )

    ready = Enum.find(messages(frames), &(&1["type"] == "session_ready"))
    assert ready != nil
    assert ready["mode"] == "warm_up"
    assert ready["state"]["wallet"]["planTier"] == "free"

    assert {:ok, _state} =
             Websocket.handle_in(
               {Jason.encode!(%{"type" => "heartbeat", "deltaSeconds" => 5}), opcode: :text},
               state
             )

    {:push, frames, _state} =
      Websocket.handle_in(
        {Jason.encode!(%{
           "type" => "interviewer_audio",
           "textOverride" => "Ceritakan pengalaman Anda"
         }), opcode: :text},
        state
      )

    transcript = Enum.find(messages(frames), &(&1["type"] == "interviewer_transcript"))
    assert transcript["original"] == "Ceritakan pengalaman Anda"

    {:push, frames, _state} =
      Websocket.handle_in(
        {Jason.encode!(%{
           "type" => "applicant_audio",
           "textOverride" => "Saya berpengalaman",
           "dubEnabled" => false
         }), opcode: :text},
        state
      )

    applicant = Enum.find(messages(frames), &(&1["type"] == "applicant_transcript"))
    assert applicant["sourceText"] == "Saya berpengalaman"

    assert {:ok, _state} = Websocket.handle_in({"bukan json", opcode: :text}, state)
  end

  defp messages(frames) when is_list(frames) do
    Enum.flat_map(frames, fn
      {:text, payload} -> [Jason.decode!(payload)]
      _ -> []
    end)
  end

  defp messages({:text, payload}), do: [Jason.decode!(payload)]
  defp messages(_), do: []
end
