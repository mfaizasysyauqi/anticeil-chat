defmodule Anticeil.Core.Plugs.CorsTest do
  use ExUnit.Case, async: true

  import Plug.Test
  import Plug.Conn, only: [get_resp_header: 2, put_req_header: 3]

  alias Anticeil.Config.Env
  alias Anticeil.Core.Plugs.Cors

  test "allows the CSRF header for trusted origins" do
    origin = Env.frontend_url()

    conn =
      conn(:options, "/api/v1/studio/templates")
      |> put_req_header("origin", origin)
      |> put_req_header("access-control-request-method", "POST")
      |> put_req_header("access-control-request-headers", "x-csrf-token")
      |> Cors.call([])

    assert get_resp_header(conn, "access-control-allow-origin") == [origin]

    [allowed] = get_resp_header(conn, "access-control-allow-headers")
    assert allowed =~ "X-CSRF-Token"
    assert conn.status == 204
  end

  test "does not allow untrusted origins" do
    conn =
      conn(:options, "/api/v1/studio/templates")
      |> put_req_header("origin", "https://evil.example.com")
      |> Cors.call([])

    assert get_resp_header(conn, "access-control-allow-origin") == []
  end

  test "passes non-preflight requests through" do
    conn =
      conn(:get, "/api/v1/studio/templates")
      |> put_req_header("origin", Env.frontend_url())
      |> Cors.call([])

    refute conn.halted
    assert conn.status == nil
  end
end
