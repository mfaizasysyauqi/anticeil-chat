defmodule Anticeil.Features.Media.UploadTypeTest do
  use ExUnit.Case, async: false

  alias Anticeil.Features.Media.UploadType

  @png <<0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x00>>

  test "menerima media yang cocok dengan deklarasinya" do
    assert {:ok, info} = UploadType.inspect_upload(@png, "image/png", "cat.png")
    assert info.detected_mime == "image/png"
    assert info.matches_declared == true
  end

  test "menolak executable" do
    assert {:error, rejection} = UploadType.inspect_upload("MZ\x90\x00", "image/png", "cat.png")
    assert rejection.error == "INVALID_FILE_TYPE"
    assert rejection.status == 400
  end

  test "menolak media yang isinya konten aktif" do
    assert {:error, rejection} =
             UploadType.inspect_upload("<html>halo</html>", "image/png", "cat.png")

    assert rejection.error == "MIME_MISMATCH"
  end

  test "menerima teks biasa dan mime generik" do
    assert {:ok, info} = UploadType.inspect_upload("halo dunia", "text/plain", "catatan.txt")
    assert info.detected_mime == "text/plain"

    assert {:ok, generic} =
             UploadType.inspect_upload(@png, "application/octet-stream", "cat.bin")

    assert generic.detected_mime == "image/png"
    assert generic.matches_declared == nil
  end
end
