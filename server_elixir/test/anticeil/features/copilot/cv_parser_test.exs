defmodule Anticeil.Features.Copilot.CvParserTest do
  use ExUnit.Case, async: false

  alias Anticeil.Features.Copilot.CvParser
  alias Anticeil.Shared.Compute.RustBridge

  test "worker binary Rust tersedia" do
    assert {:ok, path} = RustBridge.binary_path()
    assert File.exists?(path)
  end

  test "ekstraksi teks mentah dibersihkan" do
    assert CvParser.extract_raw_cv_text(%{rawText: "  Halo\r\n\r\n\r\nCV  "}) == "Halo\n\nCV"
  end

  test "ekstraksi file base64 jatuh ke teks biasa" do
    params = %{
      fileBase64: "data:text/plain;base64,SGVsbG8gQ1Y=",
      fileName: "cv.txt"
    }

    assert CvParser.extract_raw_cv_text(params) == "Hello CV"
  end

  test "tanpa input mengembalikan string kosong" do
    assert CvParser.extract_raw_cv_text(%{}) == ""
  end

  test "ringkasan heuristik dikerjakan worker Rust" do
    summary = CvParser.build_heuristic_cv_summary("Budi Santoso\nBackend Engineer\nReact, Docker", "cv.pdf")

    assert summary["headline"] == "Budi Santoso"
    assert summary["fileName"] == "cv.pdf"
    assert "React" in summary["skills"]
    assert is_binary(summary["updatedAt"])
  end

  test "operasi tidak dikenal dilaporkan sebagai error" do
    assert {:error, message} = RustBridge.compute("cv.unknown", %{})
    assert message =~ "unknown cv op"
  end
end
