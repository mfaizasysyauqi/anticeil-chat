defmodule Anticeil.Features.Community.Runtime.CallRooms do
  use GenServer

  alias Anticeil.Core.Kv

  def start_link(opts \\ []), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)

  def join(channel_id, socket_id, user, media, plan) do
    GenServer.call(__MODULE__, {:join, channel_id, socket_id, user, media, plan})
  end

  def leave(channel_id, socket_id),
    do: GenServer.call(__MODULE__, {:leave, channel_id, socket_id})

  def leave_all(socket_id), do: GenServer.call(__MODULE__, {:leave_all, socket_id})

  def toggle_media(channel_id, socket_id, media),
    do: GenServer.call(__MODULE__, {:toggle_media, channel_id, socket_id, media})

  def get_room(channel_id), do: GenServer.call(__MODULE__, {:get_room, channel_id})

  @impl true
  def init(_opts) do
    rooms =
      case Kv.get("colony_call_rooms_kv", %{}) do
        %{} = map -> map
        _ -> %{}
      end

    {:ok, %{rooms: rooms}}
  end

  @impl true
  def handle_call({:join, channel_id, socket_id, user, media, plan}, _from, state) do
    room = Map.get(state.rooms, channel_id, [])
    existing = Enum.find(room, &(is_map(&1) and &1["socketId"] == socket_id))

    is_plus =
      is_binary(plan) and Enum.any?(["plus", "team", "enterprise"], &String.contains?(plan, &1))

    if existing == nil and length(room) >= 2 and not is_plus do
      {:reply,
       {:error,
        %{
          success: false,
          code: "UPGRADE_REQUIRED",
          message:
            "Batas peserta Free plan (maksimal 2 orang) tercapai. Upgrade ke Anticeil Plus untuk group call 3+ orang."
        }}, state}
    else
      has_video = media["hasVideo"] == true
      has_audio = Map.get(media, "hasAudio", true) != false
      is_screen = media["isScreenSharing"] == true

      participant = %{
        "socketId" => socket_id,
        "userId" => user["id"],
        "userName" => user["name"] || "Pengguna Anticeil",
        "userAvatar" => user["avatar"] || nil,
        "hasVideo" => has_video,
        "hasAudio" => has_audio,
        "isScreenSharing" => is_screen,
        "mediaState" => %{
          "hasVideo" => has_video,
          "hasAudio" => has_audio,
          "isScreenSharing" => is_screen
        },
        "roomSize" => length(room) + if(existing, do: 0, else: 1),
        "joinedAt" => System.system_time(:millisecond)
      }

      next_room =
        case Enum.find_index(room, &(is_map(&1) and &1["socketId"] == socket_id)) do
          nil -> room ++ [participant]
          index -> List.replace_at(room, index, participant)
        end

      next_rooms = Map.put(state.rooms, channel_id, next_room)
      Kv.set("colony_call_rooms_kv", next_rooms)

      Anticeil.Realtime.Broadcast.broadcast_from(
        socket_id,
        "call:#{channel_id}",
        "COMMUNITY_CALL_USER_JOINED",
        participant
      )

      Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_CALL_STATE", %{
        "channelId" => channel_id,
        "active" => true,
        "participantCount" => length(next_room),
        "participants" => next_room
      })

      others = Enum.reject(next_room, &(is_map(&1) and &1["socketId"] == socket_id))

      {:reply, {:ok, %{participants: others}}, %{state | rooms: next_rooms}}
    end
  end

  def handle_call({:leave, channel_id, socket_id}, _from, state) do
    case Map.get(state.rooms, channel_id) do
      nil ->
        {:reply, nil, state}

      room ->
        remaining = Enum.reject(room, &(is_map(&1) and &1["socketId"] == socket_id))

        next_rooms =
          if remaining == [],
            do: Map.delete(state.rooms, channel_id),
            else: Map.put(state.rooms, channel_id, remaining)

        Kv.set("colony_call_rooms_kv", next_rooms)

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_CALL_STATE", %{
          "channelId" => channel_id,
          "active" => remaining != [],
          "participantCount" => length(remaining),
          "participants" => remaining
        })

        {:reply, {channel_id, remaining}, %{state | rooms: next_rooms}}
    end
  end

  def handle_call({:leave_all, socket_id}, _from, state) do
    {next_rooms, left_log} =
      Enum.reduce(state.rooms, {%{}, []}, fn {channel_id, room}, {acc, left_log} ->
        remaining = Enum.reject(room, &(is_map(&1) and &1["socketId"] == socket_id))

        if length(remaining) != length(room) do
          {put_if_non_empty(acc, channel_id, remaining), left_log ++ [{channel_id, remaining}]}
        else
          {Map.put(acc, channel_id, room), left_log}
        end
      end)

    Kv.set("colony_call_rooms_kv", next_rooms)
    {:reply, left_log, %{state | rooms: next_rooms}}
  end

  def handle_call({:toggle_media, channel_id, socket_id, media}, _from, state) do
    room = Map.get(state.rooms, channel_id, [])
    index = Enum.find_index(room, &(is_map(&1) and &1["socketId"] == socket_id))

    if index == nil do
      {:reply, nil, state}
    else
      participant =
        Enum.at(room, index)
        |> update_media("hasVideo", media["hasVideo"])
        |> update_media("hasAudio", media["hasAudio"])
        |> update_media("isScreenSharing", media["isScreenSharing"])

      next_rooms = Map.put(state.rooms, channel_id, List.replace_at(room, index, participant))
      {:reply, participant, %{state | rooms: next_rooms}}
    end
  end

  def handle_call({:get_room, channel_id}, _from, state) do
    {:reply, Map.get(state.rooms, channel_id, []), state}
  end

  defp update_media(participant, key, value) do
    if value == nil do
      participant
    else
      participant
      |> Map.put(key, value)
      |> Map.put("mediaState", Map.put(participant["mediaState"] || %{}, key, value))
    end
  end

  defp put_if_non_empty(acc, _channel_id, []), do: acc
  defp put_if_non_empty(acc, channel_id, remaining), do: Map.put(acc, channel_id, remaining)
end
