defmodule AnticeilWeb.SocketIOController do
  use AnticeilWeb, :controller

  alias Anticeil.Realtime.{Sessions}
  alias Anticeil.Features.Realtime.Runtime.Session

  @poll_attempts 15
  @poll_sleep_ms 200

  def handle(conn, params) do
    cond do
      params["transport"] == "websocket" ->
        websocket(conn, params)

      params["transport"] == "polling" and conn.method == "GET" ->
        polling_get(conn, params)

      params["transport"] == "polling" and conn.method == "POST" ->
        polling_post(conn, params)

      true ->
        conn |> send_resp(400, "Transport unknown") |> halt()
    end
  end

  defp polling_get(conn, %{"sid" => sid}) do
    case Sessions.lookup(sid) do
      nil ->
        unknown_session(conn)

      pid ->
        Session.set_http_principal(pid, conn.assigns[:principal])

        conn
        |> put_resp_content_type("text/plain")
        |> send_resp(200, wait_for_packets(pid, @poll_attempts))
    end
  end

  defp polling_get(conn, _params) do
    sid = Sessions.generate_sid()
    pid = Sessions.get_or_start(sid)

    conn
    |> put_resp_content_type("text/plain")
    |> send_resp(200, Session.handshake(pid))
  end

  defp polling_post(conn, %{"sid" => sid}) do
    case Sessions.lookup(sid) do
      nil ->
        unknown_session(conn)

      pid ->
        Session.set_http_principal(pid, conn.assigns[:principal])
        {:ok, body, conn} = read_body(conn)
        Session.receive_packets(pid, body)
        conn |> put_resp_content_type("text/plain") |> send_resp(200, "ok")
    end
  end

  defp polling_post(conn, _params), do: unknown_session(conn)

  defp websocket(conn, params) do
    sid = params["sid"]

    cond do
      sid not in [nil, ""] and Sessions.lookup(sid) == nil ->
        unknown_session(conn)

      true ->
        sid = if sid in [nil, ""], do: Sessions.generate_sid(), else: sid
        pid = Sessions.get_or_start(sid)
        Session.set_http_principal(pid, conn.assigns[:principal])

        conn
        |> WebSockAdapter.upgrade(
          Anticeil.Realtime.Websocket,
          %{sid: sid},
          timeout: 60_000
        )
        |> halt()
    end
  end

  defp wait_for_packets(pid, 0), do: Session.take_packets(pid)

  defp wait_for_packets(pid, attempts) do
    case Session.take_packets(pid) do
      "" ->
        Process.sleep(@poll_sleep_ms)
        wait_for_packets(pid, attempts - 1)

      packets ->
        packets
    end
  end

  defp unknown_session(conn) do
    conn
    |> put_status(400)
    |> json(%{code: 1, message: "Session ID unknown"})
  end
end
