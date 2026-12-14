defmodule Anticeil.Shared.Compute.Worker do
  @moduledoc """
  Pool port persisten ke worker compute Rust. Beberapa proses Rust bisa hidup
  sekaligus supaya request compute berjalan paralel; request dikorelasi lewat
  `id` envelope JSONL dan dibagi ke port dengan beban paling ringan.

  Port dibuka malas (lazy) sesuai kebutuhan dan dibuka ulang otomatis bila
  proses Rust mati, jadi kegagalan binary tidak menjatuhkan aplikasi. Ukuran
  pool bisa diatur lewat config `:anticeil_chat_api, __MODULE__, pool_size: n`.
  """

  use GenServer

  require Logger

  @default_timeout 10_000

  def start_link(_opts \\ []), do: GenServer.start_link(__MODULE__, %{}, name: __MODULE__)

  def request(envelope, timeout \\ @default_timeout) when is_map(envelope) do
    id = envelope["id"]

    if is_binary(id) do
      case encode(envelope) do
        {:ok, encoded} ->
          GenServer.call(__MODULE__, {:request, id, encoded, timeout}, timeout + 5_000)

        {:error, reason} ->
          {:error, reason}
      end
    else
      {:error, :invalid_envelope}
    end
  end

  def status, do: GenServer.call(__MODULE__, :status)

  @impl true
  def init(_opts) do
    {:ok, %{ports: [], pending: %{}}}
  end

  @impl true
  def handle_call({:request, id, encoded, timeout}, from, state) do
    case checkout_port(state) do
      {:ok, state, port} ->
        case command(port, encoded) do
          :ok ->
            timer = Process.send_after(self(), {:request_timeout, id}, timeout)
            pending = Map.put(state.pending, id, %{from: from, timer: timer, port: port})
            {:noreply, %{state | pending: pending}}

          {:error, reason} ->
            {:reply, {:error, reason}, state}
        end

      {:error, reason} ->
        {:reply, {:error, reason}, state}
    end
  end

  def handle_call(:status, _from, state) do
    ports = prune_ports(state.ports)
    first = List.first(ports)

    {:reply,
     %{
       port: first && first.port,
       port_open: first != nil,
       open_ports: length(ports),
       pool_size: pool_size(),
       pending: map_size(state.pending)
     }, %{state | ports: ports}}
  end

  @impl true
  def handle_info({port, {:data, data}}, state) when is_port(port) do
    case Enum.find_index(state.ports, &(&1.port == port)) do
      nil ->
        {:noreply, state}

      index ->
        entry = Enum.at(state.ports, index)
        {complete, [rest]} = (entry.buffer <> data) |> String.split("\n") |> Enum.split(-1)
        state = put_buffer(state, index, rest)
        {:noreply, Enum.reduce(complete, state, &resolve_line/2)}
    end
  end

  def handle_info({port, {:exit_status, status}}, state) when is_port(port) do
    Logger.warning(
      "compute Rust berhenti dengan status #{status}; port dibuka ulang saat request berikutnya"
    )

    {failed, pending} =
      Enum.split_with(state.pending, fn {_id, entry} -> entry.port == port end)

    Enum.each(failed, fn {_id, %{from: from, timer: timer}} ->
      Process.cancel_timer(timer)
      GenServer.reply(from, {:error, {:compute_exit, status}})
    end)

    {:noreply,
     %{
       state
       | ports: Enum.reject(state.ports, &(&1.port == port)),
         pending: Map.new(pending)
     }}
  end

  def handle_info({:request_timeout, id}, state) do
    case Map.pop(state.pending, id) do
      {nil, _pending} ->
        {:noreply, state}

      {%{from: from}, pending} ->
        GenServer.reply(from, {:error, :compute_timeout})
        {:noreply, %{state | pending: pending}}
    end
  end

  def handle_info(_message, state), do: {:noreply, state}

  @impl true
  def terminate(_reason, state) do
    Enum.each(state.ports, fn entry ->
      if Port.info(entry.port), do: Port.close(entry.port)
    end)

    :ok
  end

  defp encode(envelope) do
    {:ok, Jason.encode!(envelope) <> "\n"}
  rescue
    _error -> {:error, :invalid_envelope}
  end

  defp checkout_port(state) do
    ports = prune_ports(state.ports)
    state = %{state | ports: ports}

    idle = Enum.find(ports, fn entry -> pending_for(state.pending, entry.port) == 0 end)

    cond do
      idle != nil ->
        {:ok, state, idle.port}

      length(ports) < pool_size() ->
        case open_port() do
          {:ok, port} ->
            {:ok, %{state | ports: [%{port: port, buffer: ""} | ports]}, port}

          {:error, reason} ->
            if ports == [] do
              {:error, reason}
            else
              {:ok, state, least_loaded(ports, state.pending)}
            end
        end

      true ->
        {:ok, state, least_loaded(ports, state.pending)}
    end
  end

  defp least_loaded(ports, pending) do
    ports
    |> Enum.min_by(fn entry -> pending_for(pending, entry.port) end)
    |> Map.fetch!(:port)
  end

  defp pending_for(pending, port) do
    Enum.count(pending, fn {_id, entry} -> entry.port == port end)
  end

  defp prune_ports(ports), do: Enum.filter(ports, &(Port.info(&1.port) != nil))

  defp put_buffer(state, index, buffer) do
    ports = List.update_at(state.ports, index, &%{&1 | buffer: buffer})
    %{state | ports: ports}
  end

  defp open_port do
    with {:ok, binary} <- Anticeil.Shared.Compute.Binary.path() do
      port =
        Port.open({:spawn_executable, binary}, [:binary, :exit_status, :use_stdio, args: []])

      {:ok, port}
    end
  rescue
    error ->
      Logger.warning("compute Rust gagal dibuka: #{inspect(error)}")
      {:error, :compute_spawn_failed}
  end

  defp command(port, payload) do
    true = Port.command(port, payload)
    :ok
  rescue
    _error -> {:error, :compute_unavailable}
  end

  defp resolve_line(line, state) do
    case Jason.decode(String.trim(line)) do
      {:ok, %{"id" => id} = response} ->
        case Map.pop(state.pending, id) do
          {nil, _pending} ->
            state

          {%{from: from, timer: timer}, pending} ->
            Process.cancel_timer(timer)
            GenServer.reply(from, normalize(response))
            %{state | pending: pending}
        end

      _ ->
        state
    end
  end

  defp normalize(%{"ok" => true, "data" => data}), do: {:ok, data}
  defp normalize(%{"ok" => false, "error" => error}), do: {:error, error}
  defp normalize(_response), do: {:error, :invalid_response}

  defp pool_size do
    :anticeil_chat_api
    |> Application.get_env(__MODULE__, [])
    |> Keyword.get(:pool_size, default_pool_size())
  end

  defp default_pool_size do
    System.schedulers_online() |> div(2) |> max(2) |> min(8)
  end
end
