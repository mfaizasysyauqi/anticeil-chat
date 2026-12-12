defmodule AnticeilChatApiWeb.Plugs.Cors do
  import Plug.Conn

  alias AnticeilChatApi.Config.Env

  def init(opts), do: opts

  def call(conn, _opts) do
    origin = get_req_header(conn, "origin") |> List.first()

    conn =
      conn
      |> put_resp_header("vary", "Origin")
      |> put_resp_header("x-content-type-options", "nosniff")
      |> put_resp_header("referrer-policy", "strict-origin-when-cross-origin")

    conn =
      if origin && Env.is_allowed_origin(origin) do
        conn
        |> put_resp_header("access-control-allow-origin", origin)
        |> put_resp_header("access-control-allow-credentials", "true")
        |> put_resp_header("access-control-allow-methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS")
        |> put_resp_header(
          "access-control-allow-headers",
          "Authorization,Content-Type,X-Platform-Id,X-Mayar-Token,X-Callback-Token,X-Signature"
        )
      else
        conn
      end

    if conn.method == "OPTIONS" do
      conn
      |> send_resp(204, "")
      |> halt()
    else
      conn
    end
  end
end
