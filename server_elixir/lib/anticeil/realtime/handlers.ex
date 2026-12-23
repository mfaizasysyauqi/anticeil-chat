defmodule Anticeil.Realtime.Handlers do
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.AntApps.Runtime.CallAntApps
  alias Anticeil.Features.Community.Runtime.CallRooms

  def handle_event("NOTE_JOIN", data, state) do
    data = if is_map(data), do: data, else: %{}
    note_id = to_string(data["noteId"] || "")
    user_id = principal_id(state)

    cond do
      note_id == "" or user_id in [nil, ""] ->
        {state, [{:ack, %{success: false}}]}

      Anticeil.Features.Notetaker.Data.MeetingNotes.get(user_id, note_id) == nil ->
        {state, [{:ack, %{success: false}}]}

      true ->
        Anticeil.Realtime.Broadcast.broadcast_from(
          state.sid,
          "note:#{note_id}",
          "NOTE_PRESENCE",
          %{
            "noteId" => note_id,
            "userId" => user_id,
            "name" => principal_name(state),
            "joined" => true
          }
        )

        {state, [{:join_room, "note:#{note_id}"}, {:ack, %{success: true}}]}
    end
  end

  def handle_event("NOTE_LEAVE", data, state) do
    data = if is_map(data), do: data, else: %{}
    note_id = to_string(data["noteId"] || "")
    user_id = principal_id(state)

    if note_id != "" and user_id not in [nil, ""] do
      Anticeil.Realtime.Broadcast.broadcast_from(state.sid, "note:#{note_id}", "NOTE_PRESENCE", %{
        "noteId" => note_id,
        "userId" => user_id,
        "joined" => false
      })
    end

    {state, []}
  end

  def handle_event("NOTE_UPDATE", data, state) do
    data = if is_map(data), do: data, else: %{}
    note_id = to_string(data["noteId"] || "")
    note_body = data["note"]
    user_id = principal_id(state)

    if note_id == "" or not is_map(note_body) or user_id in [nil, ""] do
      {state, [{:ack, %{success: false}}]}
    else
      case Anticeil.Features.Notetaker.Data.MeetingNotes.get_owned(user_id, note_id) do
        nil ->
          {state, [{:ack, %{success: false, error: "FORBIDDEN"}}]}

        _note ->
          body = Map.put(note_body, "id", note_id)

          case Anticeil.Features.Notetaker.Data.MeetingNotes.upsert(user_id, body) do
            {:ok, saved} ->
              Anticeil.Realtime.Broadcast.broadcast_from(
                state.sid,
                "note:#{note_id}",
                "NOTE_UPDATED",
                %{"noteId" => note_id, "note" => saved, "userId" => user_id}
              )

              {state, [{:ack, %{success: true, version: saved["version"]}}]}

            {:error, {:conflict, current}} ->
              Anticeil.Realtime.Broadcast.emit_to_socket(state.sid, "NOTE_CONFLICT", %{
                "noteId" => note_id,
                "note" => current
              })

              {state, [{:ack, %{success: false, error: "CONFLICT"}}]}

            {:error, _message} ->
              {state, [{:ack, %{success: false}}]}
          end
      end
    end
  end

  def handle_event("COMMUNITY_CALL_ACTIVITY_EVENT", data, state) do
    user_id = if is_map(state.user), do: state.user["id"] || state.user["sub"], else: nil

    replies =
      CallAntApps.dispatch(
        if(is_map(data), do: data, else: %{}),
        %{sid: state.sid, user_id: user_id}
      )

    {state, replies}
  end

  def handle_event("COMMUNITY_CALL_JOIN", data, state) do
    data = if is_map(data), do: data, else: %{}
    channel_id = data["channelId"]

    session_user_id =
      if is_map(state.user), do: state.user["id"] || state.user["sub"], else: nil

    user = if is_map(data["user"]), do: data["user"], else: %{}
    user = if session_user_id in [nil, ""], do: user, else: Map.put(user, "id", session_user_id)
    media = if is_map(data["mediaState"]), do: data["mediaState"], else: data

    access =
      if channel_id in [nil, ""] or session_user_id in [nil, ""] do
        nil
      else
        Anticeil.Features.Community.Moderation.Messages.verify_channel_access(
          session_user_id,
          channel_id
        )
      end

    if channel_id in [nil, ""] or user["id"] in [nil, ""] or access == nil or not access.ok do
      {state, [{:ack, %{success: false, message: "Invalid payload"}}]}
    else
      case CallRooms.join(channel_id, state.sid, user, media, data["plan"]) do
        {:ok, %{participants: others}} ->
          {state,
           [{:join_room, "call:#{channel_id}"}, {:ack, %{success: true, participants: others}}]}

        {:error, payload} ->
          {state, [{:ack, payload}]}
      end
    end
  end

  def handle_event("COMMUNITY_CALL_SIGNAL", data, state) do
    data = if is_map(data), do: data, else: %{}
    channel_id = data["channelId"]
    signal = data["signal"]

    if channel_id in [nil, ""] or signal == nil do
      {state, []}
    else
      payload = %{
        "channelId" => channel_id,
        "fromSocketId" => state.sid,
        "fromUserId" =>
          if(is_map(state.user), do: state.user["id"] || state.user["sub"], else: nil),
        "signal" => signal
      }

      case data["targetSocketId"] do
        target when target not in [nil, ""] ->
          Anticeil.Realtime.Broadcast.emit_to_socket(target, "COMMUNITY_CALL_SIGNAL", payload)

        _ ->
          Anticeil.Realtime.Broadcast.broadcast_from(
            state.sid,
            "call:#{channel_id}",
            "COMMUNITY_CALL_SIGNAL",
            payload
          )
      end

      {state, []}
    end
  end

  def handle_event("COMMUNITY_CALL_TOGGLE_MEDIA", data, state) do
    data = if is_map(data), do: data, else: %{}
    channel_id = data["channelId"]

    participant =
      if channel_id in [nil, ""],
        do: nil,
        else: CallRooms.toggle_media(channel_id, state.sid, data)

    if participant do
      Anticeil.Realtime.Broadcast.broadcast_from(
        state.sid,
        "call:#{channel_id}",
        "COMMUNITY_CALL_PEER_MEDIA_UPDATED",
        %{
          "socketId" => state.sid,
          "userId" => participant["userId"],
          "hasVideo" => data["hasVideo"],
          "hasAudio" => data["hasAudio"],
          "isScreenSharing" => data["isScreenSharing"],
          "isSpeaking" => data["isSpeaking"]
        }
      )
    end

    {state, []}
  end

  def handle_event("COMMUNITY_CALL_RECORDING_STATE", data, state) do
    data = if is_map(data), do: data, else: %{}
    channel_id = data["channelId"]

    if channel_id not in [nil, ""] do
      user = if is_map(state.user), do: state.user, else: %{}

      Anticeil.Realtime.Broadcast.broadcast_from(
        state.sid,
        "call:#{channel_id}",
        "COMMUNITY_CALL_RECORDING_STATE",
        %{
          "channelId" => channel_id,
          "socketId" => state.sid,
          "userId" => user["id"] || user["sub"],
          "userName" => data["userName"],
          "isRecording" => data["isRecording"] == true
        }
      )
    end

    {state, []}
  end

  def handle_event("COMMUNITY_PRESENCE_UPDATE", data, state) do
    data = if is_map(data), do: data, else: %{}
    user_id = if is_map(state.user), do: state.user["id"] || state.user["sub"], else: nil

    if user_id not in [nil, "", "default-user"] do
      State.set_user_presence_status(user_id, data["status"], data["customText"])
    end

    {state, []}
  end

  def handle_event("COMMUNITY_TYPING", data, state) do
    data = if is_map(data), do: data, else: %{}
    channel_id = data["channelId"] |> to_string() |> String.trim() |> String.slice(0, 120)
    user_id = if is_map(state.user), do: state.user["id"] || state.user["sub"]

    if channel_id == "" or user_id in [nil, ""] do
      {state, []}
    else
      access =
        Anticeil.Features.Community.Moderation.Messages.verify_channel_access(
          user_id,
          channel_id
        )

      if access.ok do
        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_TYPING", %{
          "channelId" => channel_id,
          "userId" => user_id
        })
      end

      {state, []}
    end
  end

  def handle_event(event, data, state)
      when event in ["COMMUNITY_CALL_LEAVE", "COMMUNITY_VOICE_CALL_LEAVE"] do
    _ = data
    handle_leave(state)
  end

  def handle_event("COMMUNITY_STAGE_EVENT", data, state) do
    data = if is_map(data), do: data, else: %{}
    channel_id = data["channelId"] |> to_string() |> String.trim()
    sender_id = if is_map(state.user), do: state.user["id"] || state.user["sub"]
    action = to_string(data["action"] || "")

    allowed = [
      "STAGE_START",
      "STAGE_END",
      "STAGE_TOPIC_CHANGE",
      "STAGE_HAND_RAISE",
      "STAGE_SPEAKER_PROMOTE",
      "STAGE_SPEAKER_DEMOTE"
    ]

    if channel_id == "" or sender_id in [nil, ""] or action not in allowed do
      {state, []}
    else
      access =
        Anticeil.Features.Community.Moderation.Messages.verify_channel_access(
          sender_id,
          channel_id
        )

      can_moderate =
        cond do
          not access.ok ->
            false

          action == "STAGE_HAND_RAISE" ->
            true

          true ->
            meta =
              Anticeil.Features.Community.Engine.Channels.resolve_channel_meta(channel_id)

            hub_id = meta && meta.hubId
            is_privileged = stage_moderator?(hub_id, sender_id)

            if action in ["STAGE_SPEAKER_PROMOTE", "STAGE_SPEAKER_DEMOTE"] do
              is_privileged
            else
              hub_id in [nil, "", "anticeil"] or is_privileged
            end
        end

      if can_moderate do
        target_user_id =
          if action in ["STAGE_SPEAKER_PROMOTE", "STAGE_SPEAKER_DEMOTE"],
            do: to_string(data["userId"] || ""),
            else: nil

        relay =
          %{
            "channelId" => channel_id,
            "action" => action,
            "senderId" => sender_id,
            "at" => Anticeil.Core.Time.now_iso()
          }
          |> then(fn map ->
            if is_binary(data["topic"]),
              do: Map.put(map, "topic", String.slice(data["topic"], 0, 200)),
              else: map
          end)
          |> then(fn map ->
            if action == "STAGE_HAND_RAISE",
              do:
                map
                |> Map.put("userId", sender_id)
                |> Map.put("isHandRaised", data["isHandRaised"] == true),
              else: map
          end)
          |> then(fn map ->
            if target_user_id != "", do: Map.put(map, "userId", target_user_id), else: map
          end)

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_STAGE_EVENT", relay)
      end

      {state, []}
    end
  end

  def handle_event(event, data, state) do
    case event do
      "echo" ->
        {state, [{"echo:reply", data}]}

      "COMMUNITY_PING" ->
        {state, [{"COMMUNITY_PONG", %{"timestamp" => Anticeil.Core.Time.now_iso()}}]}

      "AUTH_REFRESH" ->
        {state, [{"AUTH_REFRESH_ACK", %{"ok" => true}}]}

      _ ->
        {state, []}
    end
  end

  defp stage_moderator?(hub_id, user_id) do
    if Anticeil.Core.Users.is_official_platform_admin?(user_id) do
      true
    else
      case to_string(hub_id || "") do
        "" ->
          false

        id ->
          case Anticeil.Core.Db.query(
                 "SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
                 [id, user_id]
               ) do
            {:ok, [row | _]} ->
              to_string(row["role"] || "") in ["owner", "admin", "moderator"]

            _ ->
              false
          end
      end
    end
  end

  defp handle_leave(state) do
    left_routes =
      case CallRooms.leave_all(state.sid) do
        list when is_list(list) -> list
        _ -> []
      end

    Enum.each(left_routes, fn {channel_id, _remaining} ->
      Anticeil.Realtime.Broadcast.broadcast_from(
        state.sid,
        "call:#{channel_id}",
        "COMMUNITY_CALL_USER_LEFT",
        %{
          "channelId" => channel_id,
          "socketId" => state.sid
        }
      )
    end)

    {state, []}
  end

  defp principal_id(state) do
    if is_map(state.user), do: state.user["id"] || state.user["sub"], else: nil
  end

  defp principal_name(state) do
    if is_map(state.user) do
      state.user["name"] || state.user["username"] || state.user["email"]
    end
  end
end
