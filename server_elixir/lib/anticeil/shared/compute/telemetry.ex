defmodule Anticeil.Shared.Compute.Telemetry do
  @moduledoc """
  Subscriber event bus untuk compute Rust: mengukur latensi per `id`,
  mencatat kegagalan/operasi lambat, dan menyimpan statistik agregat.
  """

  use GenServer

  require Logger

  alias Anticeil.Core.Events.EventBus

  @slow_ms 250
  @max_pending 1_000

  def start_link(_opts \\ []) do
    GenServer.start_link(__MODULE__, %{}, name: __MODULE__)
  end

  def stats do
    GenServer.call(__MODULE__, :stats)
  end

  @impl true
  def init(state) do
    :ok = EventBus.subscribe("rust:compute")
    :ok = EventBus.subscribe("rust:result")
    {:ok, Map.merge(%{pending: %{}, completed: 0, failed: 0, total_ms: 0}, state)}
  end

  @impl true
  def handle_info({:anticeil_event, "rust:compute", event}, state) do
    pending =
      state.pending
      |> Map.put(event["id"], System.monotonic_time(:millisecond))
      |> trim_pending()

    {:noreply, %{state | pending: pending}}
  end

  def handle_info({:anticeil_event, "rust:result", event}, state) do
    started_at = Map.get(state.pending, event["id"])
    elapsed = if started_at, do: System.monotonic_time(:millisecond) - started_at, else: 0
    failed = event["ok"] == false

    if failed or elapsed >= @slow_ms do
      Logger.warning(
        "compute Rust #{if failed, do: "gagal", else: "lambat"} (#{elapsed}ms): #{inspect(event["error"])}"
      )
    end

    {:noreply,
     %{
       state
       | pending: Map.delete(state.pending, event["id"]),
         completed: state.completed + 1,
         failed: state.failed + if(failed, do: 1, else: 0),
         total_ms: state.total_ms + elapsed
     }}
  end

  def handle_info(_message, state), do: {:noreply, state}

  @impl true
  def handle_call(:stats, _from, state) do
    average_ms = if state.completed > 0, do: div(state.total_ms, state.completed), else: 0

    {:reply,
     %{
       completed: state.completed,
       failed: state.failed,
       average_ms: average_ms,
       pending: map_size(state.pending)
     }, state}
  end

  defp trim_pending(pending) when map_size(pending) <= @max_pending, do: pending

  defp trim_pending(pending) do
    {oldest_id, _started_at} = Enum.min_by(pending, fn {_id, started_at} -> started_at end)
    Map.delete(pending, oldest_id)
  end
end
