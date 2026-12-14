defmodule Anticeil.Features.Copilot.Runtime.VoiceRetention do
  @moduledoc """
  Menjalankan `VoiceRetention.purge_expired/0` secara berkala sehingga suara
  kloning yang tidak dibagikan terhapus 90 hari setelah paket Nectar/Royal
  berakhir.
  """

  use GenServer

  alias Anticeil.Features.Copilot.Data.VoiceRetention

  @interval :timer.hours(6)

  def start_link(_opts \\ []), do: GenServer.start_link(__MODULE__, :ok, name: __MODULE__)

  @impl true
  def init(:ok), do: {:ok, schedule()}

  @impl true
  def handle_info(:purge, _timer) do
    VoiceRetention.purge_expired()
    {:noreply, schedule()}
  end

  def handle_info(_message, timer), do: {:noreply, timer}

  defp schedule, do: Process.send_after(self(), :purge, @interval)
end
