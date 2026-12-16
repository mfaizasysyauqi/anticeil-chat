defmodule Anticeil.Core.AuthCookies do
  @moduledoc "Cookie sesi web: token httpOnly dan token CSRF yang bisa dibaca JavaScript."

  import Plug.Conn

  @token_cookie "anticeil_token"
  @csrf_cookie "anticeil_csrf"

  def put_session(conn, token) when is_binary(token) and token != "" do
    csrf = :crypto.strong_rand_bytes(18) |> Base.url_encode64(padding: false)
    secure = conn.scheme == :https

    conn
    |> put_resp_cookie(@token_cookie, token,
      http_only: true,
      same_site: "Lax",
      secure: secure,
      path: "/"
    )
    |> put_resp_cookie(@csrf_cookie, csrf,
      http_only: false,
      same_site: "Lax",
      secure: secure,
      path: "/"
    )
  end

  def put_session(conn, _token), do: conn

  def clear(conn) do
    conn
    |> delete_resp_cookie(@token_cookie, path: "/")
    |> delete_resp_cookie(@csrf_cookie, path: "/")
  end
end
