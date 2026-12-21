defmodule Anticeil.Features.Studio.Worker do
  @moduledoc "Loop worker yang mengklaim dan mengeksekusi step studio secara berkala."

  use GenServer

  alias Anticeil.Features.Media.StorageQuota
  alias Anticeil.Features.Studio.Runner

  @interval_ms 2_000
  @max_steps_per_tick 20
  @cleanup_every_ticks 300

  def start_link(opts \\ []), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)

  @impl true
  def init(_opts) do
    schedule()
    {:ok, 0}
  end

  @impl true
  def handle_info(:tick, ticks) do
    Runner.fail_expired_steps()
    drain(@max_steps_per_tick)

    next = ticks + 1
    if rem(next, @cleanup_every_ticks) == 0, do: StorageQuota.cleanup_expired()

    schedule()
    {:noreply, next}
  end

  defp schedule, do: Process.send_after(self(), :tick, @interval_ms)

  defp drain(0), do: :ok

  defp drain(remaining) do
    case Runner.execute_next_step() do
      :idle -> :ok
      _result -> drain(remaining - 1)
    end
  end
end
