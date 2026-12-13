defmodule Anticeil.Shared.Compute.Worker do
  @moduledoc """
  Port GenServer persisten ke worker compute Rust. Satu proses Rust hidup selama
  aplikasi berjalan; request dikorelasi lewat `id` envelope JSONL sehingga tidak
  perlu spawn proses per panggilan.

  Port dibuka malas (lazy) dan dibuka ulang otomatis bila proses Rust mati,
  jadi kegagalan binary tidak menjatuhkan aplikasi.
  """

  use GenServer

  require Logger

  @default_timeout 10_000

  def start_link(_opts \\ []), do: GenServer.start_link(__MODULE__, %{}, name: __MODULE__)

  def request(envelope, timeout \\ @default_timeout) when is_map(envelope) do
    GenServer.call(__MODULE__, {:request, envelope, timeout}, timeout + 5_000)
  end

  def status, do: GenServer.call(__MODULE__, :status)

  @impl true
  def init(_opts) do
    {:ok, %{port: nil, buffer: "", pending: %{}}}
  end

  @impl true
  def handle_call({:request, envelope, timeout}, from, state) do
    id = envelope["id"]
    encoded = Jason.encode!(envelope) <> "\n"

    with true <- is_binary(id),
         {:ok, state} <- ensure_port(state),
         :ok <- command(state.port, encoded) do
      timer = Process.send_after(self(), {:request_timeout, id}, timeout)
      pending = Map.put(state.pending, id, %{from: from, timer: timer})
      {:noreply, %{state | pending: pending}}
    else
      false -> {:reply, {:error, :invalid_envelope}, state}
      {:error, reason} -> {:reply, {:error, reason}, state}
    end
  end

  def handle_call(:status, _from, state) do
    {:reply, %{port: state.port, port_open: state.port != nil, pending: map_size(state.pending)}, state}
  end

  @impl true
  def handle_info({port, {:data, data}}, %{port: port} = state) do
    {complete, [rest]} = (state.buffer <> data) |> String.split("\n") |> Enum.split(-1)
    state = Enum.reduce(complete, %{state | buffer: rest}, &resolve_line/2)
    {:noreply, state}
  end

  def handle_info({port, {:exit_status, status}}, %{port: port} = state) do
    Logger.warning(
      "compute Rust berhenti dengan status #{status}; port dibuka ulang saat request berikutnya"
    )

    Enum.each(state.pending, fn {_id, %{from: from, timer: timer}} ->
      Process.cancel_timer(timer)
      GenServer.reply(from, {:error, {:compute_exit, status}})
    end)

    {:noreply, %{state | port: nil, buffer: "", pending: %{}}}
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
    if state.port, do: Port.close(state.port)
    :ok
  end

  defp ensure_port(%{port: port} = state) when port != nil do
    if Port.info(port), do: {:ok, state}, else: open_port(%{state | port: nil})
  end

  defp ensure_port(state), do: open_port(state)

  defp open_port(state) do
    with {:ok, binary} <- Anticeil.Shared.Compute.Binary.path() do
      port =
        Port.open({:spawn_executable, binary}, [:binary, :exit_status, :use_stdio, args: []])

      {:ok, %{state | port: port}}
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
end
