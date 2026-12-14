defmodule Anticeil.Features.Scheduling.Runtime.Scheduler do
  use GenServer

  alias Anticeil.Features.Scheduling.Data.Schedules
  alias Anticeil.Features.Scheduling.Domain.ScheduleRunner

  @interval 30_000

  def start_link(opts \\ []), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)

  def tick, do: GenServer.call(__MODULE__, :tick, 30_000)

  @impl true
  def init(_opts) do
    schedule_next()
    {:ok, %{}}
  end

  @impl true
  def handle_call(:tick, _from, state) do
    dispatch_due()
    {:reply, :ok, state}
  end

  @impl true
  def handle_info(:tick, state) do
    dispatch_due()
    schedule_next()
    {:noreply, state}
  end

  def dispatch_due do
    Schedules.claim_due(5)
    |> Enum.each(fn row ->
      Task.start(fn -> ScheduleRunner.run(row) end)
    end)

    :ok
  end

  defp schedule_next, do: Process.send_after(self(), :tick, @interval)
end
