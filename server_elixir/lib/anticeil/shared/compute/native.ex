defmodule Anticeil.Shared.Compute.Native do
  @moduledoc """
  NIF mikro untuk op compute yang sangat ringan. Op berat (CV/PDF, parsing
  dokumen besar) tetap dilayani port worker `Anticeil.Shared.Compute.Worker`
  supaya scheduler BEAM tidak terblokir.
  """

  use Rustler,
    otp_app: :anticeil_chat_api,
    crate: :anticeil_nif,
    path: "../server_rust/nif"

  def supports(_op), do: :erlang.nif_error(:nif_not_loaded)

  def compute(_op, _payload_json), do: :erlang.nif_error(:nif_not_loaded)
end
