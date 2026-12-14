defmodule Anticeil.Features.Media.UploadType do
  @moduledoc """
  Deteksi tipe file asli dari magic bytes lewat worker Rust (`media.detect_type`).
  Penolakan executable dan spoofing MIME media diputuskan di sini; bila worker
  tidak tersedia, upload tetap dilanjutkan memakai MIME deklarasi klien.
  """

  require Logger

  alias Anticeil.Shared.Compute.RustBridge

  @head_size 256

  @active_content_mimes [
    "text/html",
    "application/xml",
    "text/xml",
    "text/javascript",
    "application/javascript",
    "application/json",
    "text/plain"
  ]

  def inspect_upload(buffer, declared_mime, filename) do
    head = binary_part(buffer, 0, min(byte_size(buffer), @head_size))

    payload = %{
      "headBytes" => :binary.bin_to_list(head),
      "declaredMime" => declared_mime,
      "filename" => filename
    }

    case RustBridge.compute("media.detect_type", payload) do
      {:ok, result} when is_map(result) ->
        enforce(result)

      {:error, reason} ->
        Logger.warning("deteksi tipe upload di worker Rust gagal: #{inspect(reason)}")

        {:ok, %{detected_mime: nil, category: nil, matches_declared: nil}}
    end
  end

  defp enforce(result) do
    detected_mime = result["detectedMime"]
    declared_mime = result["declaredMime"]

    cond do
      result["isExecutable"] == true ->
        {:error,
         %{
           status: 400,
           error: "INVALID_FILE_TYPE",
           message: "File executable tidak diizinkan diunggah."
         }}

      spoofed_media?(declared_mime, detected_mime) ->
        {:error,
         %{
           status: 400,
           error: "MIME_MISMATCH",
           message:
             "Tipe file sebenarnya (#{detected_mime}) tidak cocok dengan yang dideklarasikan (#{declared_mime})."
         }}

      true ->
        {:ok,
         %{
           detected_mime: detected_mime,
           category: result["category"],
           matches_declared: result["matchesDeclared"]
         }}
    end
  end

  defp spoofed_media?(declared, detected) when is_binary(declared) and is_binary(detected) do
    media_mime?(declared) and detected in @active_content_mimes
  end

  defp spoofed_media?(_declared, _detected), do: false

  defp media_mime?(mime) do
    String.starts_with?(mime, "image/") or
      String.starts_with?(mime, "video/") or
      String.starts_with?(mime, "audio/") or
      mime == "application/pdf"
  end
end
