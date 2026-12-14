defmodule Anticeil.Shared.Compute.Telemetry do
  @moduledoc """
  Subscriber event bus untuk compute Rust: mengukur latensi per `id` dan per
  op, mencatat kegagalan/operasi lambat, serta menyimpan statistik agregat
  termasuk p95 supaya keputusan pindah op ke NIF berbasis data.
  """

  use GenServer

  require Logger

  alias Anticeil.Core.Events.EventBus

  @slow_ms 250
  @max_pending 1_000
  @max_samples 256

  def start_link(_opts \\ []), do: GenServer.start_link(__MODULE__, %{}, name: __MODULE__)

  def stats, do: GenServer.call(__MODULE__, :stats)

  @impl true
  def init(state) do
    :ok = EventBus.subscribe("rust:compute")
    :ok = EventBus.subscribe("rust:result")
    {:ok, Map.merge(%{pending: %{}, completed: 0, failed: 0, total_ms: 0, ops: %{}}, state)}
  end

  @impl true
  def handle_info({:anticeil_event, "rust:compute", event}, state) do
    pending =
      state.pending
      |> Map.put(event["id"], %{
        op: event["op"] || "unknown",
        transport: event["transport"] || "port",
        started_at: System.monotonic_time(:millisecond)
      })
      |> trim_pending()

    {:noreply, %{state | pending: pending}}
  end

  def handle_info({:anticeil_event, "rust:result", event}, state) do
    entry = Map.get(state.pending, event["id"])
    elapsed = if entry, do: System.monotonic_time(:millisecond) - entry.started_at, else: 0
    op = if entry, do: entry.op, else: "unknown"
    transport = if entry, do: entry.transport, else: "unknown"
    failed = event["ok"] == false

    if failed or elapsed >= @slow_ms do
      Logger.warning(
        "compute Rust #{if failed, do: "gagal", else: "lambat"} (#{elapsed}ms) op=#{op} transport=#{transport}: #{inspect(event["error"])}"
      )
    end

    {:noreply,
     %{
       state
       | pending: Map.delete(state.pending, event["id"]),
         completed: state.completed + 1,
         failed: state.failed + if(failed, do: 1, else: 0),
         total_ms: state.total_ms + elapsed,
         ops: if(entry, do: record_op(state.ops, op, elapsed, failed), else: state.ops)
     }}
  end

  def handle_info(_message, state), do: {:noreply, state}

  @impl true
  def handle_call(:stats, _from, state) do
    average_ms = if state.completed > 0, do: div(state.total_ms, state.completed), else: 0

    per_op =
      Map.new(state.ops, fn {op, op_stats} ->
        {op,
         %{
           count: op_stats.count,
           failed: op_stats.failed,
           average_ms:
             if(op_stats.count > 0, do: div(op_stats.total_ms, op_stats.count), else: 0),
           p95_ms: percentile(op_stats.samples, 95),
           max_ms: Enum.max(op_stats.samples, fn -> 0 end)
         }}
      end)

    all_samples = Enum.flat_map(state.ops, fn {_op, op_stats} -> op_stats.samples end)

    {:reply,
     %{
       completed: state.completed,
       failed: state.failed,
       average_ms: average_ms,
       p95_ms: percentile(all_samples, 95),
       pending: map_size(state.pending),
       per_op: per_op
     }, state}
  end

  defp record_op(ops, op, elapsed, failed) do
    current = Map.get(ops, op, %{count: 0, failed: 0, total_ms: 0, samples: []})

    updated = %{
      count: current.count + 1,
      failed: current.failed + if(failed, do: 1, else: 0),
      total_ms: current.total_ms + elapsed,
      samples: Enum.take([elapsed | current.samples], @max_samples)
    }

    Map.put(ops, op, updated)
  end

  defp percentile([], _pct), do: 0

  defp percentile(samples, pct) do
    sorted = Enum.sort(samples)
    index = max(ceil(pct / 100 * length(sorted)) - 1, 0)
    Enum.at(sorted, min(index, length(sorted) - 1))
  end

  defp trim_pending(pending) when map_size(pending) <= @max_pending, do: pending

  defp trim_pending(pending) do
    {oldest_id, _entry} = Enum.min_by(pending, fn {_id, entry} -> entry.started_at end)
    Map.delete(pending, oldest_id)
  end
end
