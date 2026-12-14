defmodule Mix.Tasks.Anticeil.PurgeExpiredVoiceClones do
  @moduledoc """
  Menjalankan aturan retensi suara kloning: suara yang dibagikan ke komunitas
  disimpan permanen, sedangkan suara pribadi dihapus dari database dan storage
  90 hari setelah paket Nectar/Royal pemiliknya berakhir.

      mix anticeil.purge_expired_voice_clones
  """

  use Mix.Task

  @shortdoc "Apply the custom voice clone retention policy"

  @impl true
  def run(_args) do
    Mix.Task.run("app.start")

    %{kept: kept, extended: extended, deleted: deleted} =
      Anticeil.Features.Copilot.Data.VoiceRetention.purge_expired()

    Mix.shell().info(
      "Retensi suara: #{deleted} dihapus, #{extended} diperpanjang, #{kept} dipertahankan."
    )
  end
end
