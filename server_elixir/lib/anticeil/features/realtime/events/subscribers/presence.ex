defmodule Anticeil.Features.Realtime.Events.Subscribers.Presence do
  @moduledoc """
  Subscriber event `presence:joined` / `presence:left` dari sesi realtime.
  Menjaga daftar user online dalam memori (satu entry per user, multi-sesi aman).
  """

  use GenServer

  alias Anticeil.Core.Events.EventBus

  @joined "presence:joined"
  @left "presence:left"

  def start_link(_opts \\ []), do: GenServer.start_link(__MODULE__, initial_state(), name: __MODULE__)

  def online_users, do: GenServer.call(__MODULE__, :online_users)

  def online_count, do: GenServer.call(__MODULE__, :online_count)

  def stats, do: GenServer.call(__MODULE__, :stats)

  @impl true
  def init(state) do
    :ok = EventBus.subscribe(@joined)
    :ok = EventBus.subscribe(@left)
    {:ok, state}
  end

  @impl true
  def handle_info({:anticeil_event, @joined, event}, state) do
    user_id = to_string(event["userId"] || "")

    state =
      if user_id == "" do
        state
      else
        %{state | online: MapSet.put(state.online, user_id), joined: state.joined + 1}
      end

    {:noreply, state}
  end

  def handle_info({:anticeil_event, @left, event}, state) do
    user_id = to_string(event["userId"] || "")

    state = %{
      state
      | online: MapSet.delete(state.online, user_id),
        left: state.left + 1
    }

    {:noreply, state}
  end

  def handle_info(_message, state), do: {:noreply, state}

  @impl true
  def handle_call(:online_users, _from, state),
    do: {:reply, MapSet.to_list(state.online), state}

  def handle_call(:online_count, _from, state),
    do: {:reply, MapSet.size(state.online), state}

  def handle_call(:stats, _from, state) do
    {:reply,
     %{online: MapSet.size(state.online), joined: state.joined, left: state.left}, state}
  end

  defp initial_state, do: %{online: MapSet.new(), joined: 0, left: 0}
end
