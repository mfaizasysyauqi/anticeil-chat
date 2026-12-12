defmodule AnticeilChatApi.Features.Community.Engine.CallActivities do
  use GenServer

  alias AnticeilChatApi.Features.Users.Permissions.Policy.Relationship
  alias AnticeilChatApi.Features.Users.Permissions.Settings
  alias AnticeilChatApi.Realtime

  def start_link(opts \\ []) do
    GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  end

  def dispatch(data, sender) do
    GenServer.call(__MODULE__, {:event, data, sender})
  end

  @impl true
  def init(_opts), do: {:ok, %{activities: %{}, call_rooms: %{}}}

  @impl true
  def handle_call({:event, data, sender}, _from, engine) do
    channel_id = data["channelId"]

    if channel_id in [nil, ""] do
      {:reply, [], engine}
    else
      activity = Map.get(engine.activities, channel_id, %{})
      action = to_string(data["action"] || "")
      payload = if is_map(data["payload"]), do: data["payload"], else: %{}

      engine = %{
        engine
        | call_rooms:
            Map.update(engine.call_rooms, channel_id, MapSet.new([sender.user_id]), fn set ->
              if sender.user_id, do: MapSet.put(set, sender.user_id), else: set
            end)
      }

      case run_action(action, payload, activity, engine, channel_id, sender) do
        {:reply, replies, activity, stopped?} ->
          engine =
            if stopped? do
              %{engine | activities: Map.delete(engine.activities, channel_id)}
            else
              %{engine | activities: Map.put(engine.activities, channel_id, activity)}
            end

          Realtime.broadcast_from(
            sender.sid,
            "call:#{channel_id}",
            "COMMUNITY_CALL_ACTIVITY_EVENT",
            %{
              "channelId" => channel_id,
              "fromSocketId" => sender.sid,
              "fromUserId" => sender.user_id,
              "action" => action,
              "payload" => payload
            }
          )

          {:reply, [{:join_room, "call:#{channel_id}"} | replies], engine}
      end
    end
  end

  defp run_action("ACTIVITY_LAUNCH", payload, activity, _engine, _channel_id, sender) do
    host_uid = payload["hostUserId"] || sender.user_id

    activity =
      activity
      |> Map.put("appId", payload["appId"])
      |> Map.put("appName", payload["appName"])
      |> Map.put("colonyId", payload["colonyId"] || activity["colonyId"])
      |> Map.put("hostUserId", host_uid)
      |> Map.put("hostUserName", payload["hostUserName"])
      |> Map.put("hostUserAvatar", payload["hostUserAvatar"])

    activity =
      if host_uid not in [nil, "", "default-user"] do
        %{activityPrivacy: activity_privacy} = Settings.load_user_full_settings(host_uid)

        Map.put(activity, "joinPolicy", %{
          "shareMyActivity" => activity_privacy.shareMyActivity != false,
          "allowFriendsJoinGame" => activity_privacy.allowFriendsJoinGame != false,
          "allowVoiceParticipantsJoinGame" =>
            activity_privacy.allowVoiceParticipantsJoinGame != false,
          "colonyPrivacyMap" => activity_privacy.colonyPrivacyMap || %{},
          "activityJoinOverrides" => activity_privacy.activityJoinOverrides || %{}
        })
      else
        activity
      end

    {:reply, [], activity, false}
  end

  defp run_action("ACTIVITY_JOIN_REQUEST", payload, activity, engine, channel_id, sender) do
    requester_id = payload["userId"] || sender.user_id
    host_uid = activity["hostUserId"] || payload["hostUserId"]
    colony_id = payload["colonyId"] || activity["colonyId"]

    if host_uid && requester_id && to_string(host_uid) != to_string(requester_id) do
      %{activityPrivacy: activity_privacy} = Settings.load_user_full_settings(host_uid)
      relationship = Relationship.evaluate_relationship(requester_id, host_uid, channel_id)

      is_community_colony =
        if colony_id not in [nil, "", "anticeil"] and
             not String.starts_with?(to_string(colony_id), "dm") do
          case AnticeilChatApi.Core.Db.query(
                 "SELECT is_public, visibility FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
                 [colony_id]
               ) do
            {:ok, [row | _]} -> row["is_public"] != false and row["visibility"] != "private"
            _ -> false
          end
        else
          false
        end

      in_same_voice =
        engine.call_rooms
        |> Map.get(channel_id, MapSet.new())
        |> MapSet.member?(requester_id)

      override =
        if colony_id, do: get_in(activity_privacy.activityJoinOverrides, [colony_id])

      allowed =
        cond do
          override == false ->
            false

          override == true ->
            relationship.areFriends or in_same_voice

          relationship.areFriends and activity_privacy.allowFriendsJoinGame != false ->
            true

          not is_community_colony and in_same_voice and
              activity_privacy.allowVoiceParticipantsJoinGame != false ->
            true

          true ->
            false
        end

      if allowed do
        {:reply,
         [
           {"COMMUNITY_CALL_ACTIVITY_EVENT",
            %{
              "channelId" => channel_id,
              "fromSocketId" => "server",
              "fromUserId" => "server",
              "action" => "ACTIVITY_JOIN_APPROVED",
              "payload" => %{
                "appId" => activity["appId"],
                "appName" => activity["appName"],
                "hostUserId" => host_uid
              }
            }}
         ], activity, false}
      else
        {:reply,
         [
           {"COMMUNITY_CALL_ACTIVITY_EVENT",
            %{
              "channelId" => channel_id,
              "fromSocketId" => "server",
              "fromUserId" => "server",
              "action" => "ACTIVITY_JOIN_DENIED",
              "payload" => %{
                "appId" => activity["appId"],
                "reason" =>
                  "Pengaturan Privasi Aktivitas host tidak mengizinkan bergabung langsung tanpa permintaan."
              }
            }}
         ], activity, false}
      end
    else
      {:reply, [], activity, false}
    end
  end

  defp run_action("ACTIVITY_STOP", _payload, _activity, _engine, _channel_id, _sender) do
    {:reply, [], %{}, true}
  end

  defp run_action("YOUTUBE_CHANGE_VIDEO", payload, activity, _engine, _channel_id, _sender) do
    activity =
      activity
      |> Map.put("videoId", payload["videoId"])
      |> Map.put("currentTime", 0)
      |> Map.put("isPlaying", true)
      |> Map.put("updatedAt", System.system_time(:millisecond))
      |> then(fn act ->
        if payload["hostUserId"], do: Map.put(act, "hostUserId", payload["hostUserId"]), else: act
      end)

    {:reply, [], activity, false}
  end

  defp run_action("YOUTUBE_PLAY", payload, activity, _engine, _channel_id, _sender) do
    activity =
      activity
      |> Map.put("isPlaying", true)
      |> then(fn act ->
        if is_number(payload["currentTime"]),
          do: Map.put(act, "currentTime", payload["currentTime"]),
          else: act
      end)
      |> Map.put("updatedAt", System.system_time(:millisecond))

    {:reply, [], activity, false}
  end

  defp run_action("YOUTUBE_PAUSE", payload, activity, _engine, _channel_id, _sender) do
    activity =
      activity
      |> Map.put("isPlaying", false)
      |> then(fn act ->
        if is_number(payload["currentTime"]),
          do: Map.put(act, "currentTime", payload["currentTime"]),
          else: act
      end)
      |> Map.put("updatedAt", System.system_time(:millisecond))

    {:reply, [], activity, false}
  end

  defp run_action(action, payload, activity, _engine, _channel_id, _sender)
       when action in ["YOUTUBE_SEEK", "YOUTUBE_TIME_SYNC"] do
    activity =
      activity
      |> then(fn act ->
        if is_number(payload["currentTime"]),
          do: Map.put(act, "currentTime", payload["currentTime"]),
          else: act
      end)
      |> then(fn act ->
        if payload["isPlaying"] != nil,
          do: Map.put(act, "isPlaying", payload["isPlaying"]),
          else: act
      end)
      |> Map.put("updatedAt", System.system_time(:millisecond))

    {:reply, [], activity, false}
  end

  defp run_action("YOUTUBE_UPDATE_PLAYLIST", payload, activity, _engine, _channel_id, _sender) do
    activity =
      if is_list(payload["playlist"]),
        do: Map.put(activity, "playlist", payload["playlist"]),
        else: activity

    {:reply, [], activity, false}
  end

  defp run_action("YOUTUBE_CHANGE_HOST", payload, activity, _engine, _channel_id, _sender) do
    activity =
      activity
      |> then(fn act ->
        if payload["hostUserId"], do: Map.put(act, "hostUserId", payload["hostUserId"]), else: act
      end)
      |> then(fn act ->
        if payload["hostUserName"],
          do: Map.put(act, "hostUserName", payload["hostUserName"]),
          else: act
      end)
      |> then(fn act ->
        if payload["hostUserAvatar"] != nil,
          do: Map.put(act, "hostUserAvatar", payload["hostUserAvatar"]),
          else: act
      end)

    {:reply, [], activity, false}
  end

  defp run_action(
         "YOUTUBE_TOGGLE_EDIT_PERMISSION",
         payload,
         activity,
         _engine,
         _channel_id,
         _sender
       ) do
    activity =
      if payload["allowEveryoneEdit"] != nil,
        do: Map.put(activity, "allowEveryoneEdit", payload["allowEveryoneEdit"]),
        else: activity

    {:reply, [], activity, false}
  end

  defp run_action("YOUTUBE_SYNC_STATE", payload, activity, _engine, _channel_id, _sender) do
    activity =
      activity
      |> then(fn act ->
        if payload["videoId"], do: Map.put(act, "videoId", payload["videoId"]), else: act
      end)
      |> then(fn act ->
        if is_list(payload["playlist"]),
          do: Map.put(act, "playlist", payload["playlist"]),
          else: act
      end)
      |> then(fn act ->
        if payload["hostUserId"], do: Map.put(act, "hostUserId", payload["hostUserId"]), else: act
      end)
      |> then(fn act ->
        if payload["hostUserName"],
          do: Map.put(act, "hostUserName", payload["hostUserName"]),
          else: act
      end)
      |> then(fn act ->
        if payload["hostUserAvatar"] != nil,
          do: Map.put(act, "hostUserAvatar", payload["hostUserAvatar"]),
          else: act
      end)
      |> then(fn act ->
        if is_number(payload["currentTime"]),
          do: Map.put(act, "currentTime", payload["currentTime"]),
          else: act
      end)
      |> then(fn act ->
        if payload["isPlaying"] != nil,
          do: Map.put(act, "isPlaying", payload["isPlaying"]),
          else: act
      end)
      |> Map.put("updatedAt", System.system_time(:millisecond))

    {:reply, [], activity, false}
  end

  defp run_action("YOUTUBE_QUERY_STATE", _payload, activity, _engine, channel_id, _sender) do
    replies =
      if activity["videoId"] do
        elapsed =
          if activity["isPlaying"] && activity["updatedAt"],
            do: (System.system_time(:millisecond) - activity["updatedAt"]) / 1000,
            else: 0

        estimated = max(0, to_number(activity["currentTime"]) + elapsed)

        [
          {"COMMUNITY_CALL_ACTIVITY_EVENT",
           %{
             "channelId" => channel_id,
             "fromSocketId" => "server",
             "fromUserId" => "server",
             "action" => "YOUTUBE_SYNC_STATE",
             "payload" => %{
               "videoId" => activity["videoId"],
               "playlist" => activity["playlist"] || [],
               "hostUserId" => activity["hostUserId"],
               "hostUserName" => activity["hostUserName"],
               "hostUserAvatar" => activity["hostUserAvatar"],
               "allowEveryoneEdit" => Map.get(activity, "allowEveryoneEdit", true),
               "currentTime" => estimated,
               "isPlaying" => Map.get(activity, "isPlaying", true)
             }
           }}
        ]
      else
        []
      end

    {:reply, replies, activity, false}
  end

  defp run_action(action, _payload, activity, _engine, channel_id, _sender)
       when action in ["ACTIVITY_QUERY", "QUERY_ACTIVE_ACTIVITY"] do
    replies =
      if activity["appId"] && get_in(activity, ["joinPolicy", "shareMyActivity"]) != false do
        [
          {"COMMUNITY_CALL_ACTIVITY_EVENT",
           %{
             "channelId" => channel_id,
             "fromSocketId" => "server",
             "fromUserId" => "server",
             "action" => "ACTIVITY_LAUNCH",
             "payload" => %{
               "appId" => activity["appId"],
               "appName" => activity["appName"] || activity["appId"],
               "hostUserId" => activity["hostUserId"],
               "colonyId" => activity["colonyId"],
               "joinPolicy" => activity["joinPolicy"]
             }
           }}
        ]
      else
        []
      end

    {:reply, replies, activity, false}
  end

  defp run_action("CHESS_MOVE", payload, activity, _engine, _channel_id, _sender) do
    activity =
      activity
      |> Map.put("chessFen", payload["fen"])
      |> Map.put("chessHistory", payload["history"] || [])
      |> Map.put("chessLastMove", payload["move"])
      |> Map.put("chessTurn", payload["turn"])
      |> then(fn act ->
        if payload["whitePlayer"],
          do: Map.put(act, "chessWhitePlayer", payload["whitePlayer"]),
          else: act
      end)
      |> then(fn act ->
        if payload["blackPlayer"],
          do: Map.put(act, "chessBlackPlayer", payload["blackPlayer"]),
          else: act
      end)

    {:reply, [], activity, false}
  end

  defp run_action("CHESS_CLAIM_ROLE", payload, activity, _engine, _channel_id, _sender) do
    activity =
      case payload["role"] do
        "white" -> Map.put(activity, "chessWhitePlayer", payload["player"])
        "black" -> Map.put(activity, "chessBlackPlayer", payload["player"])
        _ -> activity
      end

    {:reply, [], activity, false}
  end

  defp run_action("CHESS_RESET", _payload, activity, _engine, _channel_id, _sender) do
    activity =
      activity
      |> Map.delete("chessFen")
      |> Map.delete("chessHistory")
      |> Map.delete("chessLastMove")
      |> Map.delete("chessTurn")

    {:reply, [], activity, false}
  end

  defp run_action("CHESS_QUERY_STATE", _payload, activity, _engine, channel_id, _sender) do
    replies =
      if activity["chessFen"] || activity["chessWhitePlayer"] || activity["chessBlackPlayer"] do
        [
          {"COMMUNITY_CALL_ACTIVITY_EVENT",
           %{
             "channelId" => channel_id,
             "fromSocketId" => "server",
             "fromUserId" => "server",
             "action" => "CHESS_SYNC_STATE",
             "payload" => %{
               "fen" => activity["chessFen"],
               "history" => activity["chessHistory"] || [],
               "lastMove" => activity["chessLastMove"],
               "turn" => activity["chessTurn"],
               "whitePlayer" => activity["chessWhitePlayer"],
               "blackPlayer" => activity["chessBlackPlayer"]
             }
           }}
        ]
      else
        []
      end

    {:reply, replies, activity, false}
  end

  defp run_action(_action, _payload, activity, _engine, _channel_id, _sender) do
    {:reply, [], activity, false}
  end

  defp to_number(nil), do: 0
  defp to_number(value) when is_number(value), do: value
  defp to_number(_), do: 0
end
