defmodule Anticeil.Features.AntApps.Runtime.CallAntApps do
  use GenServer

  alias Anticeil.Features.Community.Runtime.LiveActivity
  alias Anticeil.Features.ColorCards.Domain.Game
  alias Anticeil.Features.Users.Permissions.Policy.Relationship
  alias Anticeil.Features.Users.Permissions.Settings

  def start_link(opts \\ []) do
    GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  end

  def dispatch(data, sender) do
    GenServer.call(__MODULE__, {:event, data, sender})
  end

  @impl true
  def init(_opts), do: {:ok, %{antapps: %{}, call_rooms: %{}}}

  @impl true
  def handle_call({:event, data, sender}, _from, engine) do
    channel_id = data["channelId"]

    if channel_id in [nil, ""] do
      {:reply, [], engine}
    else
      antapp = Map.get(engine.antapps, channel_id, %{})
      action = to_string(data["action"] || "")
      payload = if is_map(data["payload"]), do: data["payload"], else: %{}

      engine = %{
        engine
        | call_rooms:
            Map.update(engine.call_rooms, channel_id, MapSet.new([sender.user_id]), fn set ->
              if sender.user_id, do: MapSet.put(set, sender.user_id), else: set
            end)
      }

      case run_action(action, payload, antapp, engine, channel_id, sender) do
        {:reply, replies, antapp, stopped?} ->
          engine =
            if stopped? do
              %{engine | antapps: Map.delete(engine.antapps, channel_id)}
            else
              %{engine | antapps: Map.put(engine.antapps, channel_id, antapp)}
            end

          Anticeil.Realtime.Broadcast.broadcast_from(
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

  defp run_action("ACTIVITY_LAUNCH", payload, antapp, _engine, _channel_id, sender) do
    host_uid = payload["hostUserId"] || sender.user_id

    antapp =
      antapp
      |> Map.put("appId", payload["appId"])
      |> Map.put("appName", payload["appName"])
      |> Map.put("colonyId", payload["colonyId"] || antapp["colonyId"])
      |> Map.put("hostUserId", host_uid)
      |> Map.put("hostUserName", payload["hostUserName"])
      |> Map.put("hostUserAvatar", payload["hostUserAvatar"])

    antapp =
      if host_uid not in [nil, "", "default-user"] do
        %{activityPrivacy: activity_privacy} = Settings.load_user_full_settings(host_uid)

        Map.put(antapp, "joinPolicy", %{
          "shareMyActivity" => activity_privacy.shareMyActivity != false,
          "allowFriendsJoinGame" => activity_privacy.allowFriendsJoinGame != false,
          "allowVoiceParticipantsJoinGame" =>
            activity_privacy.allowVoiceParticipantsJoinGame != false,
          "colonyPrivacyMap" => activity_privacy.colonyPrivacyMap || %{},
          "activityJoinOverrides" => activity_privacy.activityJoinOverrides || %{}
        })
      else
        antapp
      end

    {:reply, [], antapp, false}
  end

  defp run_action("ACTIVITY_JOIN_REQUEST", payload, antapp, engine, channel_id, sender) do
    requester_id = payload["userId"] || sender.user_id
    host_uid = antapp["hostUserId"] || payload["hostUserId"]
    colony_id = payload["colonyId"] || antapp["colonyId"]

    if host_uid && requester_id && to_string(host_uid) != to_string(requester_id) do
      %{activityPrivacy: activity_privacy} = Settings.load_user_full_settings(host_uid)
      relationship = Relationship.evaluate_relationship(requester_id, host_uid, channel_id)

      is_community_colony =
        if colony_id not in [nil, "", "anticeil"] and
             not String.starts_with?(to_string(colony_id), "dm") do
          case Anticeil.Core.Db.query(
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
                "appId" => antapp["appId"],
                "appName" => antapp["appName"],
                "hostUserId" => host_uid
              }
            }}
         ], antapp, false}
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
                "appId" => antapp["appId"],
                "reason" =>
                  "Pengaturan Privasi Aktivitas host tidak mengizinkan bergabung langsung tanpa permintaan."
              }
            }}
         ], antapp, false}
      end
    else
      {:reply, [], antapp, false}
    end
  end

  defp run_action("ACTIVITY_STOP", payload, antapp, _engine, _channel_id, sender) do
    previous_app_id = payload["previousAppId"] || antapp["appId"]

    if previous_app_id not in [nil, ""] do
      [antapp["hostUserId"], sender.user_id]
      |> Enum.reject(&(&1 in [nil, "", "default-user"]))
      |> Enum.uniq()
      |> Enum.each(&LiveActivity.clear_if_app(&1, previous_app_id))
    end

    {:reply, [], %{}, true}
  end

  defp run_action("YOUTUBE_CHANGE_VIDEO", payload, antapp, _engine, _channel_id, _sender) do
    antapp =
      antapp
      |> Map.put("videoId", payload["videoId"])
      |> Map.put("currentTime", 0)
      |> Map.put("isPlaying", true)
      |> Map.put("updatedAt", System.system_time(:millisecond))
      |> then(fn act ->
        if payload["hostUserId"], do: Map.put(act, "hostUserId", payload["hostUserId"]), else: act
      end)

    {:reply, [], antapp, false}
  end

  defp run_action("YOUTUBE_PLAY", payload, antapp, _engine, _channel_id, _sender) do
    antapp =
      antapp
      |> Map.put("isPlaying", true)
      |> then(fn act ->
        if is_number(payload["currentTime"]),
          do: Map.put(act, "currentTime", payload["currentTime"]),
          else: act
      end)
      |> Map.put("updatedAt", System.system_time(:millisecond))

    {:reply, [], antapp, false}
  end

  defp run_action("YOUTUBE_PAUSE", payload, antapp, _engine, _channel_id, _sender) do
    antapp =
      antapp
      |> Map.put("isPlaying", false)
      |> then(fn act ->
        if is_number(payload["currentTime"]),
          do: Map.put(act, "currentTime", payload["currentTime"]),
          else: act
      end)
      |> Map.put("updatedAt", System.system_time(:millisecond))

    {:reply, [], antapp, false}
  end

  defp run_action(action, payload, antapp, _engine, _channel_id, _sender)
       when action in ["YOUTUBE_SEEK", "YOUTUBE_TIME_SYNC"] do
    antapp =
      antapp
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

    {:reply, [], antapp, false}
  end

  defp run_action("YOUTUBE_UPDATE_PLAYLIST", payload, antapp, _engine, _channel_id, _sender) do
    antapp =
      if is_list(payload["playlist"]),
        do: Map.put(antapp, "playlist", payload["playlist"]),
        else: antapp

    {:reply, [], antapp, false}
  end

  defp run_action("YOUTUBE_CHANGE_HOST", payload, antapp, _engine, _channel_id, _sender) do
    antapp =
      antapp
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

    {:reply, [], antapp, false}
  end

  defp run_action(
         "YOUTUBE_TOGGLE_EDIT_PERMISSION",
         payload,
         antapp,
         _engine,
         _channel_id,
         _sender
       ) do
    antapp =
      if payload["allowEveryoneEdit"] != nil,
        do: Map.put(antapp, "allowEveryoneEdit", payload["allowEveryoneEdit"]),
        else: antapp

    {:reply, [], antapp, false}
  end

  defp run_action("YOUTUBE_SYNC_STATE", payload, antapp, _engine, _channel_id, _sender) do
    antapp =
      antapp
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

    {:reply, [], antapp, false}
  end

  defp run_action("YOUTUBE_QUERY_STATE", _payload, antapp, _engine, channel_id, _sender) do
    replies =
      if antapp["videoId"] do
        elapsed =
          if antapp["isPlaying"] && antapp["updatedAt"],
            do: (System.system_time(:millisecond) - antapp["updatedAt"]) / 1000,
            else: 0

        estimated = max(0, to_number(antapp["currentTime"]) + elapsed)

        [
          {"COMMUNITY_CALL_ACTIVITY_EVENT",
           %{
             "channelId" => channel_id,
             "fromSocketId" => "server",
             "fromUserId" => "server",
             "action" => "YOUTUBE_SYNC_STATE",
             "payload" => %{
               "videoId" => antapp["videoId"],
               "playlist" => antapp["playlist"] || [],
               "hostUserId" => antapp["hostUserId"],
               "hostUserName" => antapp["hostUserName"],
               "hostUserAvatar" => antapp["hostUserAvatar"],
               "allowEveryoneEdit" => Map.get(antapp, "allowEveryoneEdit", true),
               "currentTime" => estimated,
               "isPlaying" => Map.get(antapp, "isPlaying", true)
             }
           }}
        ]
      else
        []
      end

    {:reply, replies, antapp, false}
  end

  defp run_action(action, _payload, antapp, _engine, channel_id, _sender)
       when action in ["ACTIVITY_QUERY", "QUERY_ACTIVE_ACTIVITY"] do
    replies =
      if antapp["appId"] && get_in(antapp, ["joinPolicy", "shareMyActivity"]) != false do
        [
          {"COMMUNITY_CALL_ACTIVITY_EVENT",
           %{
             "channelId" => channel_id,
             "fromSocketId" => "server",
             "fromUserId" => "server",
             "action" => "ACTIVITY_LAUNCH",
             "payload" => %{
               "appId" => antapp["appId"],
               "appName" => antapp["appName"] || antapp["appId"],
               "hostUserId" => antapp["hostUserId"],
               "colonyId" => antapp["colonyId"],
               "joinPolicy" => antapp["joinPolicy"]
             }
           }}
        ]
      else
        []
      end

    {:reply, replies, antapp, false}
  end

  defp run_action("CHESS_MOVE", payload, antapp, _engine, _channel_id, _sender) do
    antapp =
      antapp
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

    {:reply, [], antapp, false}
  end

  defp run_action("CHESS_CLAIM_ROLE", payload, antapp, _engine, _channel_id, _sender) do
    antapp =
      case payload["role"] do
        "white" -> Map.put(antapp, "chessWhitePlayer", payload["player"])
        "black" -> Map.put(antapp, "chessBlackPlayer", payload["player"])
        _ -> antapp
      end

    {:reply, [], antapp, false}
  end

  defp run_action("CHESS_RESET", _payload, antapp, _engine, _channel_id, _sender) do
    antapp =
      antapp
      |> Map.delete("chessFen")
      |> Map.delete("chessHistory")
      |> Map.delete("chessLastMove")
      |> Map.delete("chessTurn")

    {:reply, [], antapp, false}
  end

  defp run_action("CHESS_QUERY_STATE", _payload, antapp, _engine, channel_id, _sender) do
    replies =
      if antapp["chessFen"] || antapp["chessWhitePlayer"] || antapp["chessBlackPlayer"] do
        [
          {"COMMUNITY_CALL_ACTIVITY_EVENT",
           %{
             "channelId" => channel_id,
             "fromSocketId" => "server",
             "fromUserId" => "server",
             "action" => "CHESS_SYNC_STATE",
             "payload" => %{
               "fen" => antapp["chessFen"],
               "history" => antapp["chessHistory"] || [],
               "lastMove" => antapp["chessLastMove"],
               "turn" => antapp["chessTurn"],
               "whitePlayer" => antapp["chessWhitePlayer"],
               "blackPlayer" => antapp["chessBlackPlayer"]
             }
           }}
        ]
      else
        []
      end

    {:reply, replies, antapp, false}
  end

  defp run_action("COLOR_CARDS_JOIN", _payload, antapp, _engine, _channel_id, sender) do
    user_id = to_string(sender.user_id || "")
    players = antapp["colorCardsPlayers"] || []

    players =
      if user_id in ["", "nil"] or user_id in players, do: players, else: players ++ [user_id]

    antapp = Map.put(antapp, "colorCardsPlayers", players)
    {:reply, color_cards_ack(antapp, user_id), antapp, false}
  end

  defp run_action("COLOR_CARDS_QUERY_STATE", _payload, antapp, _engine, _channel_id, sender) do
    {:reply, color_cards_ack(antapp, to_string(sender.user_id || "")), antapp, false}
  end

  defp run_action("COLOR_CARDS_START", _payload, antapp, _engine, channel_id, sender) do
    players = antapp["colorCardsPlayers"] || []

    if length(players) < 2 do
      {:reply, [{:ack, %{"colorCards" => %{"error" => "min_two_players"}}}], antapp, false}
    else
      state = Game.new_game(players)
      antapp = Map.put(antapp, "colorCards", state)
      color_cards_broadcast(channel_id, sender, antapp)
      {:reply, color_cards_ack(antapp, to_string(sender.user_id || "")), antapp, false}
    end
  end

  defp run_action("COLOR_CARDS_PLAY", payload, antapp, _engine, channel_id, sender) do
    index = payload["index"] |> to_number() |> trunc()
    color = parse_color(payload["color"])

    color_cards_apply(antapp, channel_id, sender, fn state, user_id ->
      Game.play(state, user_id, index, color)
    end)
  end

  defp run_action("COLOR_CARDS_DRAW", _payload, antapp, _engine, channel_id, sender) do
    color_cards_apply(antapp, channel_id, sender, fn state, user_id -> Game.draw(state, user_id) end)
  end

  defp run_action("COLOR_CARDS_PASS", _payload, antapp, _engine, channel_id, sender) do
    color_cards_apply(antapp, channel_id, sender, fn state, user_id -> Game.pass(state, user_id) end)
  end

  defp run_action("COLOR_CARDS_UNO", _payload, antapp, _engine, channel_id, sender) do
    color_cards_apply(antapp, channel_id, sender, fn state, user_id ->
      Game.call_uno(state, user_id)
    end)
  end

  defp run_action("COLOR_CARDS_CATCH_UNO", payload, antapp, _engine, channel_id, sender) do
    accused = to_string(payload["accused"] || "")

    color_cards_apply(antapp, channel_id, sender, fn state, user_id ->
      Game.catch_uno(state, user_id, accused)
    end)
  end

  defp run_action(_action, _payload, antapp, _engine, _channel_id, _sender) do
    {:reply, [], antapp, false}
  end

  defp color_cards_apply(antapp, channel_id, sender, fun) do
    user_id = to_string(sender.user_id || "")

    case antapp["colorCards"] do
      nil ->
        {:reply, [{:ack, %{"colorCards" => %{"error" => "game_not_started"}}}], antapp, false}

      state ->
        result =
          case fun.(state, user_id) do
            {:ok, next} -> {:ok, next}
            {:ok, next, _card} -> {:ok, next}
            {:error, reason} -> {:error, reason}
          end

        case result do
          {:ok, next} ->
            next =
              case Game.call_uno(next, user_id) do
                {:ok, called} -> called
                _ -> next
              end

            antapp =
              antapp
              |> Map.put("colorCards", next)
              |> Map.put("colorCardsLastActor", user_id)

            color_cards_broadcast(channel_id, sender, antapp)
            {:reply, color_cards_ack(antapp, user_id), antapp, false}

          {:error, reason} ->
            {:reply, [{:ack, %{"colorCards" => %{"error" => to_string(reason)}}}], antapp, false}
        end
    end
  end

  defp color_cards_broadcast(channel_id, sender, antapp) do
    state = antapp["colorCards"]

    Anticeil.Realtime.Broadcast.broadcast_from(
      sender.sid,
      "call:#{channel_id}",
      "COMMUNITY_CALL_ACTIVITY_EVENT",
      %{
        "channelId" => channel_id,
        "fromSocketId" => "server",
        "fromUserId" => "server",
        "action" => "COLOR_CARDS_STATE",
        "payload" =>
          state
          |> Game.public_state("server")
          |> Map.put(:last_actor, antapp["colorCardsLastActor"])
      }
    )
  end

  defp color_cards_ack(antapp, user_id) do
    case antapp["colorCards"] do
      nil ->
        [{:ack, %{"colorCards" => %{"players" => antapp["colorCardsPlayers"] || []}}}]

      state ->
        snapshot =
          state
          |> Game.public_state(user_id)
          |> Map.put(:joined, antapp["colorCardsPlayers"] || [])
          |> Map.put(:last_actor, antapp["colorCardsLastActor"])

        [{:ack, %{"colorCards" => snapshot}}]
    end
  end

  defp parse_color("red"), do: :red
  defp parse_color("yellow"), do: :yellow
  defp parse_color("green"), do: :green
  defp parse_color("blue"), do: :blue
  defp parse_color(_value), do: nil

  defp to_number(nil), do: 0
  defp to_number(value) when is_number(value), do: value
  defp to_number(_), do: 0
end
