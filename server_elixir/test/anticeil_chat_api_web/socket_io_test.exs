defmodule AnticeilChatApiWeb.SocketIOTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  test "engine.io handshake, socket.io connect, echo and room broadcast over polling" do
    session = sign_up("socket@example.com")

    handshake = request(:get, "/api/socket.io/?EIO=4&transport=polling")
    assert handshake.status == 200
    assert String.starts_with?(handshake.resp_body, "0")

    open = handshake.resp_body |> String.slice(1..-1//1) |> Jason.decode!()
    sid = open["sid"]
    assert open["upgrades"] == ["websocket"]
    assert open["pingInterval"] == 25_000
    assert open["pingTimeout"] == 20_000

    connect_body = "40" <> Jason.encode!(%{"token" => session["token"]})

    connect =
      raw_request(:post, "/api/socket.io/?EIO=4&transport=polling&sid=#{sid}", connect_body)

    assert connect.status == 200
    assert connect.resp_body == "ok"

    polled = request(:get, "/api/socket.io/?EIO=4&transport=polling&sid=#{sid}")
    assert String.starts_with?(polled.resp_body, "40")
    sio = polled.resp_body |> String.slice(2..-1//1) |> Jason.decode!()
    assert is_binary(sio["sid"])

    echo_body = ~s(42["echo",{"hello":"world"}])

    echo_post =
      raw_request(:post, "/api/socket.io/?EIO=4&transport=polling&sid=#{sid}", echo_body)

    assert echo_post.resp_body == "ok"

    echo_reply = request(:get, "/api/socket.io/?EIO=4&transport=polling&sid=#{sid}")
    assert echo_reply.resp_body == ~s(42["echo:reply",{"hello":"world"}])

    AnticeilChatApi.Realtime.emit_to_user(session["id"], "TEST_EVENT", %{"x" => 1})

    broadcast = request(:get, "/api/socket.io/?EIO=4&transport=polling&sid=#{sid}")
    assert broadcast.resp_body == ~s(42["TEST_EVENT",{"x":1}])

    ping = raw_request(:post, "/api/socket.io/?EIO=4&transport=polling&sid=#{sid}", "2")
    assert ping.resp_body == "ok"
    pong = request(:get, "/api/socket.io/?EIO=4&transport=polling&sid=#{sid}")
    assert pong.resp_body == "3"

    unknown = request(:get, "/api/socket.io/?EIO=4&transport=polling&sid=doesnotexist")
    assert unknown.status == 400
    assert json_body(unknown)["message"] == "Session ID unknown"
  end

  test "socket.io connect without a token still connects but joins no rooms" do
    handshake = request(:get, "/api/socket.io/?EIO=4&transport=polling")
    sid = handshake.resp_body |> String.slice(1..-1//1) |> Jason.decode!() |> Map.fetch!("sid")

    raw_request(:post, "/api/socket.io/?EIO=4&transport=polling&sid=#{sid}", "40")
    polled = request(:get, "/api/socket.io/?EIO=4&transport=polling&sid=#{sid}")
    assert String.starts_with?(polled.resp_body, "40")

    AnticeilChatApi.Realtime.emit_to_user("someone", "TEST_EVENT", %{"x" => 1})
    empty = request(:get, "/api/socket.io/?EIO=4&transport=polling&sid=#{sid}")
    assert empty.resp_body == ""
  end

  defp raw_request(method, path, body) do
    conn(method, path, body)
    |> put_req_header("content-type", "text/plain;charset=UTF-8")
    |> AnticeilChatApiWeb.Endpoint.call([])
  end
end
