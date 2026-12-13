defmodule Anticeil.Features.Badges.Events.Subscribers.BadgeUpdates do
  @moduledoc """
  Subscriber event `badges:updated`. Mencatat badge terakhir yang berubah per
  user dan total update, sehingga konsumen (profil, notifikasi) tidak perlu
  memanggil ulang evaluator badge.
  """

  use GenServer

  alias Anticeil.Core.{Time, Events.EventBus}

  @topic "badges:updated"
  @max_users 1_000

  def start_link(_opts \\ []), do: GenServer.start_link(__MODULE__, initial_state(), name: __MODULE__)

  def last_update(user_id), do: GenServer.call(__MODULE__, {:last_update, to_string(user_id)})

  def stats, do: GenServer.call(__MODULE__, :stats)

  @impl true
  def init(state) do
    :ok = EventBus.subscribe(@topic)
    {:ok, state}
  end

  @impl true
  def handle_info({:anticeil_event, @topic, event}, state) do
    user_id = to_string(event["userId"] || "")

    state =
      if user_id == "" do
        state
      else
        %{
          state
          | last: state.last |> Map.put(user_id, Time.now_iso()) |> trim(),
            total: state.total + 1
        }
      end

    {:noreply, state}
  end

  def handle_info(_message, state), do: {:noreply, state}

  @impl true
  def handle_call({:last_update, user_id}, _from, state),
    do: {:reply, Map.get(state.last, user_id), state}

  def handle_call(:stats, _from, state), do: {:reply, state, state}

  defp initial_state, do: %{last: %{}, total: 0}

  defp trim(last) when map_size(last) <= @max_users, do: last

  defp trim(last) do
    {key, _at} = Enum.min_by(last, fn {_user, at} -> at end)
    Map.delete(last, key)
  end
end
