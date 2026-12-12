defmodule Anticeil.Realtime.Websocket do
  @behaviour WebSock

  alias Anticeil.Realtime.{Sessions}
  alias Anticeil.Features.Realtime.Runtime.Session

  @impl true
  def init(%{sid: sid}) do
    pid = Sessions.get_or_start(sid)
    Session.ws_attached(pid, self())

    case Session.ws_init(pid) do
      {:send_open, packet} -> {:push, {:text, packet}, %{session: pid}}
      :ok -> {:ok, %{session: pid}}
    end
  end

  @impl true
  def handle_in({data, opcode: :text}, state) do
    case Session.ws_packets(state.session, data) do
      {:ok, []} ->
        {:ok, state}

      {:ok, packets} ->
        {:push, Enum.map(packets, &{:text, &1}), state}
    end
  end

  def handle_in({_data, _opcode}, state), do: {:ok, state}

  @impl true
  def handle_info({:engine_packet, packet}, state) do
    {:push, {:text, packet}, state}
  end

  def handle_info(_message, state), do: {:ok, state}

  @impl true
  def terminate(_reason, state) do
    Session.ws_closed(state.session)
    :ok
  end
end
