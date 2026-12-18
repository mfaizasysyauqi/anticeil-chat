defmodule AnticeilWeb.CommunityEngineCallTest do
  use Anticeil.DbCase, async: false

  @moduletag :db
  @rs <<30>>

  test "voice call rooms enforce the free limit and relay signals and media" do
    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      name VARCHAR,
      hub_id VARCHAR(128),
      is_direct_message BOOLEAN DEFAULT FALSE
    )
    """)

    Repo.query!(
      "ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS is_direct_message BOOLEAN DEFAULT FALSE"
    )

    user_a = sign_up("call-a@example.com")
    user_b = sign_up("call-b@example.com")
    user_c = sign_up("call-c@example.com")

    sid_a = connect(user_a["token"])
    sid_b = connect(user_b["token"])
    sid_c = connect(user_c["token"])
    channel = "call_ch_#{System.system_time(:microsecond)}_#{System.unique_integer([:positive])}"

    Anticeil.Core.Db.query(
      "INSERT INTO anticeil_community_channels (id, name, hub_id, is_direct_message) VALUES ($1, 'Call', 'anticeil', false) ON CONFLICT (id) DO NOTHING",
      [channel]
    )

    ack_a = join_call(sid_a, 1, channel, user_a)
    assert ack_a["success"] == true, "ack_a: #{inspect(ack_a)}"

    ack_b = join_call(sid_b, 2, channel, user_b)
    assert ack_b["success"] == true
    assert length(ack_b["participants"]) == 1

    ack_c = join_call(sid_c, 3, channel, user_c)
    assert ack_c["code"] == "UPGRADE_REQUIRED"

    send_event(sid_b, "COMMUNITY_CALL_SIGNAL", %{
      "channelId" => channel,
      "targetSocketId" => sid_a,
      "signal" => %{"sdp" => "offer"}
    })

    signal = poll_until(sid_a, &(&1["event"] == "COMMUNITY_CALL_SIGNAL"))
    assert signal["data"]["signal"]["sdp"] == "offer"
    assert signal["data"]["fromSocketId"] == sid_b

    send_event(sid_a, "COMMUNITY_CALL_TOGGLE_MEDIA", %{
      "channelId" => channel,
      "hasVideo" => true,
      "hasAudio" => false
    })

    media = poll_until(sid_b, &(&1["event"] == "COMMUNITY_CALL_PEER_MEDIA_UPDATED"))
    assert media["data"]["hasVideo"] == true
    assert media["data"]["hasAudio"] == false

    assert length(Anticeil.Features.Community.Runtime.CallRooms.get_room(channel)) == 2

    room_response = request(:get, "/v1/channels/#{channel}/call")
    assert room_response.status == 200
    room_body = json_body(room_response)
    assert room_body["active"] == true
    assert room_body["participantCount"] == 2

    send_event(sid_a, "COMMUNITY_CALL_LEAVE", %{})

    left = poll_until(sid_b, &(&1["event"] == "COMMUNITY_CALL_USER_LEFT"))
    assert left["data"]["socketId"] == sid_a
  end

  defp join_call(sid, ack_id, channel, user) do
    send_ack_event(sid, ack_id, "COMMUNITY_CALL_JOIN", %{
      "channelId" => channel,
      "user" => %{"id" => user["id"], "name" => user["firstName"] || "User"}
    })

    poll_until(sid, &(&1["ack"] == to_string(ack_id)))
    |> then(& &1["data"])
  end

  defp poll_until(sid, predicate, attempts \\ 30) do
    Enum.reduce_while(1..attempts, nil, fn _, _ ->
      case Enum.find(poll_events(sid), predicate) do
        nil ->
          Process.sleep(50)
          {:cont, nil}

        found ->
          {:halt, found}
      end
    end)
  end

  defp connect(token) do
    handshake = request(:get, "/api/socket.io/?EIO=4&transport=polling")
    sid = handshake.resp_body |> String.slice(1..-1//1) |> Jason.decode!() |> Map.fetch!("sid")

    raw_request(:post, poll_path(sid), "40" <> Jason.encode!(%{"token" => token}))
    _ack = request(:get, poll_path(sid))
    sid
  end

  defp send_event(sid, event, data) do
    raw_request(:post, poll_path(sid), "42" <> Jason.encode!([event, data]))
  end

  defp send_ack_event(sid, ack_id, event, data) do
    raw_request(:post, poll_path(sid), "42#{ack_id}" <> Jason.encode!([event, data]))
  end

  defp poll_events(sid) do
    request(:get, poll_path(sid)).resp_body
    |> String.split(@rs)
    |> Enum.flat_map(fn packet ->
      cond do
        String.starts_with?(packet, "42") ->
          case Jason.decode(String.slice(packet, 2..-1//1)) do
            {:ok, [event, data]} -> [%{"event" => event, "data" => data}]
            _ -> []
          end

        String.starts_with?(packet, "43") ->
          case Regex.run(~r/^43(\d+)(.*)$/s, packet) do
            [_, ack_id, json] ->
              case Jason.decode(json) do
                {:ok, [payload]} -> [%{"ack" => ack_id, "data" => payload}]
                _ -> []
              end

            _ ->
              []
          end

        true ->
          []
      end
    end)
  end

  defp poll_path(sid), do: "/api/socket.io/?EIO=4&transport=polling&sid=#{sid}"

  defp raw_request(method, path, body) do
    conn(method, path, body)
    |> put_req_header("content-type", "text/plain;charset=UTF-8")
    |> AnticeilWeb.Endpoint.call([])
  end
end
