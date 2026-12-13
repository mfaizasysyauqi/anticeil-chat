defmodule Anticeil.Features.Community.Events.Subscribers.Notifications do
  @moduledoc """
  Subscriber event `notifications:created`. Menjaga hitungan notifikasi baru
  per user dalam memori, terpisah dari penyimpanan utama di Postgres/KV.
  """

  use GenServer

  alias Anticeil.Core.Events.EventBus

  @topic "notifications:created"
  @max_users 1_000

  def start_link(_opts \\ []), do: GenServer.start_link(__MODULE__, initial_state(), name: __MODULE__)

  def unread_count(user_id), do: GenServer.call(__MODULE__, {:unread_count, to_string(user_id)})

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
          | counts: state.counts |> Map.update(user_id, 1, &(&1 + 1)) |> trim(),
            total: state.total + 1
        }
      end

    {:noreply, state}
  end

  def handle_info(_message, state), do: {:noreply, state}

  @impl true
  def handle_call({:unread_count, user_id}, _from, state) do
    {:reply, Map.get(state.counts, user_id, 0), state}
  end

  def handle_call(:stats, _from, state), do: {:reply, state, state}

  defp initial_state, do: %{counts: %{}, total: 0}

  defp trim(counts) when map_size(counts) <= @max_users, do: counts

  defp trim(counts) do
    {key, _count} = Enum.min_by(counts, fn {_user, count} -> count end)
    Map.delete(counts, key)
  end
end
