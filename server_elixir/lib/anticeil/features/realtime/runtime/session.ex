defmodule Anticeil.Features.Realtime.Runtime.Session do
  use GenServer

  alias Anticeil.Core.{Jwt, Principal}
  alias Anticeil.Core.Events.EventBus
  alias Anticeil.Features.Auth.Data.ApiKeys
  alias Anticeil.Realtime.Handlers

  @ping_interval 25_000
  @registry Anticeil.Realtime.Registry
  @rs <<30>>

  def start_link(sid), do: GenServer.start_link(__MODULE__, sid)

  def handshake(pid), do: GenServer.call(pid, :handshake)
  def ws_init(pid), do: GenServer.call(pid, :ws_init)
  def receive_packets(pid, payload), do: GenServer.call(pid, {:receive_packets, payload}, 120_000)
  def take_packets(pid), do: GenServer.call(pid, :take_packets)
  def ws_attached(pid, ws_pid), do: GenServer.call(pid, {:ws_attached, ws_pid})
  def ws_packets(pid, payload), do: GenServer.call(pid, {:ws_packets, payload}, 120_000)
  def ws_closed(pid), do: GenServer.cast(pid, :ws_closed)
  def user(pid), do: GenServer.call(pid, :user)
  def send_packet(pid, packet), do: GenServer.call(pid, {:send_packet, packet})
  def set_http_principal(pid, principal), do: GenServer.cast(pid, {:http_principal, principal})

  @impl true
  def init(sid) do
    case Registry.register(@registry, sid, nil) do
      {:ok, _} ->
        Phoenix.PubSub.subscribe(Anticeil.PubSub, "realtime:room:global")
        Phoenix.PubSub.subscribe(Anticeil.PubSub, "realtime:room:socket:#{sid}")
        Process.send_after(self(), :ping, @ping_interval)

        {:ok,
         %{
           sid: sid,
           sio_sid: Base.encode16(:crypto.strong_rand_bytes(8), case: :lower),
           user: nil,
           rooms: MapSet.new(),
           queue: :queue.new(),
           ws_pid: nil,
           transport: :polling,
           connected: false,
           handshaked: false,
           pong_pending: false,
           http_principal: nil
         }}

      {:error, _} ->
        {:stop, :already_registered}
    end
  end

  @impl true
  def handle_call(:handshake, _from, state) do
    {:reply, open_packet(state.sid, ["websocket"]), %{state | handshaked: true}}
  end

  def handle_call(:ws_init, _from, state) do
    if state.handshaked do
      {:reply, :ok, state}
    else
      {:reply, {:send_open, open_packet(state.sid, [])},
       %{state | handshaked: true, transport: :websocket}}
    end
  end

  def handle_call({:receive_packets, payload}, _from, state) do
    packets = String.split(payload, @rs)
    state = Enum.reduce(packets, state, &handle_packet/2)

    if Enum.member?(packets, "1") do
      {:stop, :normal, :ok, state}
    else
      {:reply, :ok, state}
    end
  end

  def handle_call(:take_packets, _from, state) do
    {packets, queue} = pop_all(state.queue)
    {:reply, Enum.join(packets, @rs), %{state | queue: queue}}
  end

  def handle_call({:ws_attached, ws_pid}, _from, state) do
    {:reply, :ok, %{state | ws_pid: ws_pid}}
  end

  def handle_call({:ws_packets, payload}, _from, state) do
    packets = String.split(payload, @rs)

    {state, responses} =
      Enum.reduce(packets, {state, []}, fn packet, {acc, responses} ->
        case packet do
          "2probe" ->
            {acc, responses ++ ["3probe"]}

          "5" ->
            {upgrade_transport(acc), responses}

          _ ->
            {handle_packet(packet, acc), responses}
        end
      end)

    {:reply, {:ok, responses}, state}
  end

  def handle_call(:user, _from, state), do: {:reply, state.user, state}

  def handle_call({:send_packet, packet}, _from, state) do
    {:reply, :ok, deliver(state, packet)}
  end

  @impl true
  def handle_cast({:http_principal, principal}, state) do
    if state.connected do
      {:noreply, state}
    else
      {:noreply, %{state | http_principal: principal}}
    end
  end

  def handle_cast(:ws_closed, state) do
    if state.transport == :websocket do
      {:stop, :normal, state}
    else
      {:noreply, %{state | ws_pid: nil}}
    end
  end

  @impl true
  def handle_info(:ping, state) do
    if state.pong_pending do
      {:stop, :normal, state}
    else
      state = deliver(state, "2")
      Process.send_after(self(), :ping, @ping_interval)
      {:noreply, %{state | pong_pending: true}}
    end
  end

  def handle_info({:realtime_event, event, payload}, state) do
    {:noreply, deliver(state, "42" <> Jason.encode!([event, payload]))}
  end

  def handle_info({:realtime_event_from, sender_sid, event, payload}, state) do
    if sender_sid == state.sid do
      {:noreply, state}
    else
      {:noreply, deliver(state, "42" <> Jason.encode!([event, payload]))}
    end
  end

  def handle_info(_message, state), do: {:noreply, state}

  defp open_packet(sid, upgrades) do
    "0" <>
      Jason.encode!(%{
        "sid" => sid,
        "upgrades" => upgrades,
        "pingInterval" => @ping_interval,
        "pingTimeout" => 20_000,
        "maxPayload" => 1_000_000
      })
  end

  defp handle_packet("2", state), do: deliver(state, "3")
  defp handle_packet("3", state), do: %{state | pong_pending: false}
  defp handle_packet("40" <> rest, state), do: connect_socket(state, rest)
  defp handle_packet("41" <> _rest, state), do: disconnect_socket(state)
  defp handle_packet("42" <> rest, state), do: handle_event_packet(state, rest)
  defp handle_packet(_packet, state), do: state

  defp connect_socket(state, rest) do
    Anticeil.Features.Community.Engine.Bootstrap.ensure_tables()

    auth =
      case Jason.decode(rest) do
        {:ok, %{} = payload} -> payload
        _ -> %{}
      end

    {user, rooms} = authenticate(auth, state.http_principal)

    state =
      rooms
      |> Enum.reduce(%{state | connected: true, user: user}, fn room, acc ->
        unless MapSet.member?(acc.rooms, room) do
          Phoenix.PubSub.subscribe(Anticeil.PubSub, "realtime:room:#{room}")
        end

        %{acc | rooms: MapSet.put(acc.rooms, room)}
      end)

    publish_presence("presence:joined", state)

    deliver(state, "40" <> Jason.encode!(%{"sid" => state.sio_sid}))
  end

  defp authenticate(auth, http_principal) do
    case resolve_token_principal(auth["token"]) do
      nil -> authenticate_http_principal(http_principal)
      principal -> {principal, rooms_for(principal)}
    end
  end

  defp resolve_token_principal(token) do
    case Jwt.verify(token) do
      nil ->
        case ApiKeys.resolve(token) do
          %{} = principal -> Principal.verify_principal_active(principal)
          nil -> nil
        end

      decoded ->
        Principal.verify_principal_active(decoded)
    end
  end

  defp authenticate_http_principal(principal) when is_map(principal) do
    case principal["id"] || principal["sub"] do
      id when is_binary(id) and id != "" -> {principal, rooms_for(principal)}
      _ -> {nil, []}
    end
  end

  defp authenticate_http_principal(_), do: {nil, []}

  defp rooms_for(active) do
    platform_id = get_in(active, ["platform", "id"]) || active["platformId"]

    [
      if(active["projectId"], do: "project:#{active["projectId"]}"),
      if(platform_id, do: "platform:#{platform_id}"),
      if(active["id"], do: "user:#{active["id"]}")
    ]
    |> Enum.reject(&is_nil/1)
  end

  defp disconnect_socket(state) do
    publish_presence("presence:left", state)

    Enum.each(state.rooms, fn room ->
      Phoenix.PubSub.unsubscribe(Anticeil.PubSub, "realtime:room:#{room}")
    end)

    %{state | connected: false, rooms: MapSet.new(), user: nil}
  end

  defp handle_event_packet(state, rest) do
    {ack_id, json} = split_ack_id(rest)

    case Jason.decode(json) do
      {:ok, [event | args]} when is_binary(event) ->
        data = List.first(args)
        {state, replies} = Handlers.handle_event(event, data, state)

        ack_payload =
          Enum.find_value(replies, fn
            {:ack, payload} -> payload
            _ -> nil
          end)

        state =
          Enum.reduce(replies, state, fn
            {:join_room, room}, acc ->
              join_room_local(acc, room)

            {:ack, _payload}, acc ->
              acc

            {reply_event, payload}, acc ->
              deliver(acc, "42" <> Jason.encode!([reply_event, payload]))
          end)

        if ack_id do
          deliver(state, "43#{ack_id}" <> Jason.encode!([ack_payload || %{}]))
        else
          state
        end

      _ ->
        state
    end
  end

  defp split_ack_id(rest) do
    case Regex.run(~r/^(\d+)(.*)$/s, rest) do
      [_, ack_id, json] -> {ack_id, json}
      _ -> {nil, rest}
    end
  end

  defp join_room_local(state, room) do
    unless MapSet.member?(state.rooms, room) do
      Phoenix.PubSub.subscribe(Anticeil.PubSub, "realtime:room:#{room}")
    end

    %{state | rooms: MapSet.put(state.rooms, room)}
  end

  defp upgrade_transport(state) do
    {packets, queue} = pop_all(state.queue)

    Enum.each(packets, fn packet ->
      if state.ws_pid, do: send(state.ws_pid, {:engine_packet, packet})
    end)

    %{state | transport: :websocket, queue: queue}
  end

  defp deliver(state, packet) do
    if state.transport == :websocket and state.ws_pid do
      send(state.ws_pid, {:engine_packet, packet})
      state
    else
      %{state | queue: :queue.in(packet, state.queue)}
    end
  end

  defp pop_all(queue), do: pop_all(queue, [])

  defp pop_all(queue, acc) do
    case :queue.out(queue) do
      {{:value, packet}, rest} -> pop_all(rest, [packet | acc])
      {:empty, rest} -> {Enum.reverse(acc), rest}
    end
  end

  @impl true
  def terminate(_reason, state) do
    publish_presence("presence:left", state)

    try do
      Anticeil.Features.Community.Runtime.CallRooms.leave_all(state.sid)
    rescue
      _ -> :ok
    end

    :ok
  end

  defp publish_presence(topic, state) do
    case state.user do
      %{"id" => user_id} when is_binary(user_id) and user_id != "" ->
        EventBus.publish(topic, %{"userId" => user_id, "sid" => state.sid})

      _ ->
        :ok
    end
  end
end
