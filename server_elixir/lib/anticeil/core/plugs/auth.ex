defmodule AnticeilChatApiWeb.Plugs.Auth do
  import Plug.Conn

  alias AnticeilChatApi.Core.Principal

  def init(opts), do: opts

  def call(conn, _opts) do
    case get_req_header(conn, "authorization") do
      ["Bearer " <> token] ->
        case Principal.verify_jwt_token(token) do
          nil ->
            conn
            |> assign(:principal, nil)
            |> assign(:auth_rejected, true)

          verified ->
            case Principal.verify_principal_active(verified) do
              nil ->
                conn
                |> assign(:principal, nil)
                |> assign(:auth_rejected, true)

              active ->
                assign(conn, :principal, active)
            end
        end

      _ ->
        assign(conn, :principal, nil)
    end
  end
end
