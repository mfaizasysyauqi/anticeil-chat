defmodule AnticeilChatApi.Features.Chat.Translation.MemoryCache do
  use GenServer

  def start_link(opts \\ []) do
    GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  end

  def get(hash), do: GenServer.call(__MODULE__, {:get, hash})

  def put(hash, entry, limit), do: GenServer.call(__MODULE__, {:put, hash, entry, limit})

  @impl true
  def init(_opts), do: {:ok, %{map: %{}, queue: :queue.new()}}

  @impl true
  def handle_call({:get, hash}, _from, state) do
    {:reply, Map.get(state.map, hash), state}
  end

  @impl true
  def handle_call({:put, hash, entry, limit}, _from, state) do
    if Map.has_key?(state.map, hash) do
      {:reply, :ok, %{state | map: Map.put(state.map, hash, entry)}}
    else
      {map, queue} = evict(state.map, state.queue, limit)
      queue = :queue.in(hash, queue)
      {:reply, :ok, %{map: Map.put(map, hash, entry), queue: queue}}
    end
  end

  defp evict(map, queue, limit) when map_size(map) < limit, do: {map, queue}

  defp evict(map, queue, limit) do
    case :queue.out(queue) do
      {{:value, oldest}, rest} -> evict(Map.delete(map, oldest), rest, limit)
      {:empty, rest} -> {map, rest}
    end
  end
end
