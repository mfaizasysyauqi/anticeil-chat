defmodule AnticeilChatApiWeb.CopilotWebsocketController do
  use AnticeilChatApiWeb, :controller

  alias AnticeilChatApi.Core.{Jwt, Principal}
  alias AnticeilChatApi.Features.Copilot.Websocket

  def upgrade(conn, params) do
    token =
      cond do
        params["token"] not in [nil, ""] ->
          params["token"]

        true ->
          case get_req_header(conn, "authorization") do
            ["Bearer " <> token] -> token
            _ -> nil
          end
      end

    user_id =
      with token when is_binary(token) <- token,
           %{} = decoded <- Jwt.verify(token),
           %{} = active <- Principal.verify_principal_active(decoded) do
        to_string(active["id"] || active["sub"] || "")
      else
        _ -> ""
      end

    if user_id == "" do
      conn |> send_resp(401, "Unauthorized") |> halt()
    else
      conn
      |> WebSockAdapter.upgrade(Websocket, %{user_id: user_id}, timeout: 120_000)
      |> halt()
    end
  end
end
