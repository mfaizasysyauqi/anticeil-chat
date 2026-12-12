defmodule Anticeil.Features.Community.Runtime.AutomodState do
  use GenServer

  def start_link(opts \\ []) do
    GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  end

  def get_repeated(key), do: GenServer.call(__MODULE__, {:get_repeated, key})
  def put_repeated(key, value), do: GenServer.call(__MODULE__, {:put_repeated, key, value})
  def get_rate(key), do: GenServer.call(__MODULE__, {:get_rate, key})
  def put_rate(key, value), do: GenServer.call(__MODULE__, {:put_rate, key, value})

  def check_message_rate(key, now) do
    GenServer.call(__MODULE__, {:message_rate, key, now})
  end

  @impl true
  def init(_opts), do: {:ok, %{repeated: %{}, rate: %{}, message_rate: %{}}}

  @impl true
  def handle_call({:get_repeated, key}, _from, state) do
    {:reply, Map.get(state.repeated, key), state}
  end

  def handle_call({:put_repeated, key, value}, _from, state) do
    {:reply, :ok, %{state | repeated: Map.put(state.repeated, key, value)}}
  end

  def handle_call({:get_rate, key}, _from, state) do
    {:reply, Map.get(state.rate, key, 0), state}
  end

  def handle_call({:put_rate, key, value}, _from, state) do
    {:reply, :ok, %{state | rate: Map.put(state.rate, key, value)}}
  end

  def handle_call({:message_rate, key, now}, _from, state) do
    times = Map.get(state.message_rate, key, []) |> Enum.filter(&(now - &1 < 5000))

    if length(times) >= 5 do
      {:reply, :limited, %{state | message_rate: Map.put(state.message_rate, key, times)}}
    else
      {:reply, :ok, %{state | message_rate: Map.put(state.message_rate, key, [now | times])}}
    end
  end
end
