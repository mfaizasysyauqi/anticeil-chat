defmodule Anticeil.Features.Media.AttachmentMeta do
  @moduledoc "Perhitungan metadata retensi attachment (murni, dipakai runtime dan data layer)."

  alias Anticeil.Core.Time

  def compute_attachment_meta(row, live_paused \\ nil) do
    paused =
      if is_nil(live_paused), do: row["is_paused"] == true, else: live_paused

    remaining = max(0, to_int(row["remaining_ttl_seconds"]))
    expired = row["deleted_at"] != nil or remaining <= 0
    last_ms = Anticeil.Core.Time.parse_ms(row["last_ticked_at"])

    expires_at =
      if paused or expired do
        nil
      else
        Time.to_js_iso(DateTime.from_unix!(last_ms + remaining * 1000, :millisecond))
      end

    expired_iso = Time.to_js_iso(row["expired_at"] || row["deleted_at"])

    base = %{"retentionPaused" => paused, "expiresAt" => expires_at, "expired" => expired}
    base = if expired_iso, do: Map.put(base, "expiredAt", expired_iso), else: base

    if row["created_at"] do
      Map.put(base, "uploadedAt", Time.to_js_iso(row["created_at"]))
    else
      base
    end
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_int(_), do: 0
end
