defmodule AnticeilChatApi.Features.Community.Automod.State do
  use GenServer

  def start_link(opts \\ []) do
    GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  end

  def get_repeated(key), do: GenServer.call(__MODULE__, {:get_repeated, key})
  def put_repeated(key, value), do: GenServer.call(__MODULE__, {:put_repeated, key, value})
  def get_rate(key), do: GenServer.call(__MODULE__, {:get_rate, key})
  def put_rate(key, value), do: GenServer.call(__MODULE__, {:put_rate, key, value})

  @impl true
  def init(_opts), do: {:ok, %{repeated: %{}, rate: %{}}}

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
end
