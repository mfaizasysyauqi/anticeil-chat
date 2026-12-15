defmodule AnticeilWeb.DriveFilesTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.DriveFiles

  setup do
    Application.put_env(:anticeil_chat_api, :drive_http_options, plug: {Req.Test, __MODULE__})

    on_exit(fn ->
      Application.delete_env(:anticeil_chat_api, :drive_http_options)
    end)

    :ok
  end

  test "lists files from Drive" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_drive_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "GET"
      assert conn.request_path == "/drive/v3/files"
      assert conn.query_string =~ "trashed"
      assert Plug.Conn.get_req_header(conn, "authorization") == ["Bearer drive-token"]

      Req.Test.json(conn, %{
        "files" => [
          %{
            "id" => "file-1",
            "name" => "Catatan Rapat",
            "mimeType" => "application/vnd.google-apps.document",
            "modifiedTime" => "2026-12-14T10:00:00Z",
            "webViewLink" => "https://docs.google.com/document/d/file-1"
          }
        ]
      })
    end)

    assert {:ok, [file]} = DriveFiles.list_files(user_id)
    assert file["name"] == "Catatan Rapat"
    assert file["mimeType"] == "application/vnd.google-apps.document"
  end

  test "searches by name or full text" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_drive_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert URI.decode_www_form(conn.query_string) =~ "fullText contains 'anggaran'"
      Req.Test.json(conn, %{"files" => []})
    end)

    assert {:ok, []} = DriveFiles.search_files(user_id, %{"query" => "anggaran"})
  end

  test "reads a Google Docs file as plain text" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_drive_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      case conn.request_path do
        "/drive/v3/files/file-1" ->
          Req.Test.json(conn, %{
            "id" => "file-1",
            "name" => "Notulen",
            "mimeType" => "application/vnd.google-apps.document"
          })

        "/drive/v3/files/file-1/export" ->
          Plug.Conn.send_resp(conn, 200, "Isi dokumen rapat")
      end
    end)

    assert {:ok, file} = DriveFiles.read_file(user_id, "file-1")
    assert file["name"] == "Notulen"
    assert file["content"] == "Isi dokumen rapat"
  end

  test "rejects unsupported binary files" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_drive_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      Req.Test.json(conn, %{"id" => "file-2", "name" => "video.mp4", "mimeType" => "video/mp4"})
    end)

    assert {:error, message} = DriveFiles.read_file(user_id, "file-2")
    assert message =~ "video/mp4"
  end

  test "returns not_connected without a Drive credential" do
    assert {:error, :not_connected} = DriveFiles.list_files("u_without_drive")
  end

  defp seed_drive_connector(user_id) do
    Kv.set("drive_connector_#{user_id}", %{
      "accessToken" => "drive-token",
      "refreshToken" => "refresh-token",
      "expiresAt" => System.system_time(:millisecond) + 3_600_000,
      "accountName" => "user@example.com"
    })
  end
end
