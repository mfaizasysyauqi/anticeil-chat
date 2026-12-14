defmodule Anticeil.Features.Copilot.Data.VoiceRetention do
  @moduledoc """
  Aturan retensi suara kloning:

  - Dibagikan ke komunitas (`share_to_community`): tersimpan permanen, tanpa
    tanggal kadaluarsa.
  - Tidak dibagikan: selama pemilik masih berlangganan Nectar/Royal masa
    berlaku diperpanjang bergulir; setelah langganan berakhir diberi grace
    period 90 hari lalu dihapus dari database dan storage.
  """

  alias Anticeil.Core.Db
  alias Anticeil.Features.Copilot.Data.VoiceSamples
  alias Anticeil.Features.Copilot.Wallet

  @grace_days 90
  @clone_tiers ["nectar", "royal"]

  def grace_days, do: @grace_days

  def purge_expired do
    Db.query(
      "UPDATE voice_profiles SET expires_at = NULL WHERE provider = 'custom_clone' AND share_to_community = TRUE AND expires_at IS NOT NULL"
    )

    case Db.query(
           "SELECT id, owner_user_id, sample_storage_key, expires_at FROM voice_profiles WHERE provider = 'custom_clone' AND share_to_community = FALSE"
         ) do
      {:ok, rows} ->
        Enum.reduce(rows, %{kept: 0, extended: 0, deleted: 0}, &process/2)

      _ ->
        %{kept: 0, extended: 0, deleted: 0}
    end
  end

  defp process(row, acc) do
    id = row["id"]
    owner = row["owner_user_id"]

    cond do
      owner in [nil, ""] ->
        %{acc | kept: acc.kept + 1}

      plan_tier(owner) in @clone_tiers ->
        renew(id)
        %{acc | extended: acc.extended + 1}

      is_nil(row["expires_at"]) ->
        renew(id)
        %{acc | kept: acc.kept + 1}

      expired?(row["expires_at"]) ->
        delete(id, owner, row["sample_storage_key"])
        %{acc | deleted: acc.deleted + 1}

      true ->
        %{acc | kept: acc.kept + 1}
    end
  end

  defp plan_tier(user_id) do
    user_id
    |> Wallet.get_or_sync_user_copilot_wallet()
    |> Map.get(:planTier, "free")
  rescue
    _ -> "free"
  end

  defp renew(id) do
    Db.query(
      "UPDATE voice_profiles SET expires_at = NOW() + make_interval(days => $2) WHERE id = $1",
      [id, @grace_days]
    )
  end

  defp delete(id, owner, storage_key) do
    VoiceSamples.delete(storage_key)
    Db.query("DELETE FROM voice_profiles WHERE id = $1", [id])

    key = "copilot_custom_voices_#{owner}"

    case Anticeil.Core.Kv.get(key, []) do
      list when is_list(list) ->
        Anticeil.Core.Kv.set(key, Enum.reject(list, &(&1["id"] == id)))

      _ ->
        :ok
    end
  end

  defp expired?(nil), do: false

  defp expired?(%DateTime{} = expires_at), do: DateTime.compare(expires_at, DateTime.utc_now()) == :lt

  defp expired?(%NaiveDateTime{} = expires_at) do
    NaiveDateTime.compare(expires_at, NaiveDateTime.utc_now()) == :lt
  end

  defp expired?(other) do
    case DateTime.from_iso8601(to_string(other)) do
      {:ok, dt, _} -> expired?(dt)
      _ -> false
    end
  end
end
