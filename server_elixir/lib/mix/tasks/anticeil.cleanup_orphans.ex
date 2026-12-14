defmodule Mix.Tasks.Anticeil.CleanupOrphans do
  @shortdoc "Hapus colony dan group DM tanpa anggota beserta seluruh datanya"

  @moduledoc """
  Membersihkan data yatim:

      mix anticeil.cleanup_orphans

  Colony tanpa anggota manusia dihapus beserta channel, pesan, notifikasi,
  dan media terkait. Group DM yang daftar anggotanya kosong juga dihapus.
  """

  use Mix.Task

  @impl true
  def run(_args) do
    Mix.Task.run("app.start")
    result = Anticeil.Features.Community.Engine.Purge.purge_orphans()

    Mix.shell().info(
      "hubs=#{result.hubsPurged} group_dms=#{result.groupDmsPurged} orphan_channels=#{result.orphanChannelsPurged} orphan_messages=#{result.orphanMessagesPurged}"
    )
  end
end
