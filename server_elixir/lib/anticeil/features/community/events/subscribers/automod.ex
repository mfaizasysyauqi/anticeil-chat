defmodule Anticeil.Features.Community.Events.Subscribers.Automod do
  @moduledoc """
  Subscriber event `automod:incident`. Menyimpan hitungan insiden per rule
  agar konsumen lain (dashboard, audit, alarm) tidak perlu memanggil modul automod.
  """

  use GenServer

  alias Anticeil.Core.Events.EventBus

  @topic "automod:incident"
  @max_rules 200

  def start_link(_opts \\ []), do: GenServer.start_link(__MODULE__, %{}, name: __MODULE__)

  def stats, do: GenServer.call(__MODULE__, :stats)

  @impl true
  def init(state) do
    :ok = EventBus.subscribe(@topic)
    {:ok, state}
  end

  @impl true
  def handle_info({:anticeil_event, @topic, event}, state) do
    rule = to_string(event["rule"] || "unknown")
    state = state |> Map.update(rule, 1, &(&1 + 1)) |> trim()
    {:noreply, state}
  end

  def handle_info(_message, state), do: {:noreply, state}

  @impl true
  def handle_call(:stats, _from, state), do: {:reply, state, state}

  defp trim(state) when map_size(state) <= @max_rules, do: state

  defp trim(state) do
    {key, _count} = Enum.min_by(state, fn {_rule, count} -> count end)
    Map.delete(state, key)
  end
end
