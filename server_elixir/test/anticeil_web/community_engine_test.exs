defmodule AnticeilChatApiWeb.CommunityEngineTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  @rs <<30>>

  test "call activity events broadcast within the call room and answer state queries" do
    user_a = sign_up("engine-a@example.com")
    user_b = sign_up("engine-b@example.com")
    sid_a = connect(user_a["token"])
    sid_b = connect(user_b["token"])
    channel_id = "call_ch_#{System.unique_integer([:positive])}"

    send_event(sid_a, "COMMUNITY_CALL_ACTIVITY_EVENT", %{
      "channelId" => channel_id,
      "action" => "YOUTUBE_CHANGE_VIDEO",
      "payload" => %{"videoId" => "vid1"}
    })

    send_event(sid_b, "COMMUNITY_CALL_ACTIVITY_EVENT", %{
      "channelId" => channel_id,
      "action" => "YOUTUBE_PLAY",
      "payload" => %{"currentTime" => 5}
    })

    received_a = poll_events(sid_a)
    play_event = Enum.find(received_a, &(&1["action"] == "YOUTUBE_PLAY"))
    assert play_event != nil
    assert play_event["fromUserId"] == user_b["id"]

    send_event(sid_a, "COMMUNITY_CALL_ACTIVITY_EVENT", %{
      "channelId" => channel_id,
      "action" => "YOUTUBE_QUERY_STATE",
      "payload" => %{}
    })

    sync = poll_events(sid_a) |> Enum.find(&(&1["action"] == "YOUTUBE_SYNC_STATE"))
    assert sync != nil
    assert sync["payload"]["videoId"] == "vid1"
    assert sync["payload"]["isPlaying"] == true

    received_b = poll_events(sid_b)
    assert Enum.any?(received_b, &(&1["action"] == "YOUTUBE_QUERY_STATE"))
  end

  test "activity launch can be queried back" do
    user = sign_up("engine-launch@example.com")
    sid = connect(user["token"])
    channel_id = "call_launch_#{System.unique_integer([:positive])}"

    send_event(sid, "COMMUNITY_CALL_ACTIVITY_EVENT", %{
      "channelId" => channel_id,
      "action" => "ACTIVITY_LAUNCH",
      "payload" => %{"appId" => "youtube", "appName" => "YouTube", "hostUserId" => user["id"]}
    })

    send_event(sid, "COMMUNITY_CALL_ACTIVITY_EVENT", %{
      "channelId" => channel_id,
      "action" => "ACTIVITY_QUERY",
      "payload" => %{}
    })

    launch =
      poll_events(sid)
      |> Enum.find(&(&1["action"] == "ACTIVITY_LAUNCH" and &1["fromUserId"] == "server"))

    assert launch != nil
    assert launch["payload"]["appId"] == "youtube"
  end

  test "engine schema creates the extended tables" do
    AnticeilChatApi.Features.Community.Engine.Schema.ensure_schema()

    expected_tables = [
      "anticeil_assignments",
      "anticeil_call_logs",
      "anticeil_community_channel_reads",
      "anticeil_channel_notifications",
      "anticeil_community_server_emojis",
      "anticeil_community_server_stickers",
      "anticeil_community_server_sounds",
      "anticeil_user_profiles",
      "anticeil_blocked_users",
      "anticeil_dm_clears",
      "anticeil_message_hides",
      "anticeil_colony_templates",
      "anticeil_colony_apps",
      "anticeil_key_value"
    ]

    {:ok, %{rows: rows}} =
      Repo.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")

    existing = rows |> Enum.map(&List.first/1) |> MapSet.new()

    for table <- expected_tables do
      assert MapSet.member?(existing, table), "expected table #{table} to exist"
    end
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

  defp poll_events(sid) do
    request(:get, poll_path(sid)).resp_body
    |> String.split(@rs)
    |> Enum.flat_map(fn packet ->
      if String.starts_with?(packet, "42") do
        case Jason.decode(String.slice(packet, 2..-1//1)) do
          {:ok, [event, data]} -> [Map.put(stringify(data), "event", event)]
          _ -> []
        end
      else
        []
      end
    end)
  end

  defp stringify(data) when is_map(data), do: data
  defp stringify(_), do: %{}

  defp poll_path(sid), do: "/api/socket.io/?EIO=4&transport=polling&sid=#{sid}"

  defp raw_request(method, path, body) do
    conn(method, path, body)
    |> put_req_header("content-type", "text/plain;charset=UTF-8")
    |> AnticeilChatApiWeb.Endpoint.call([])
  end
end
