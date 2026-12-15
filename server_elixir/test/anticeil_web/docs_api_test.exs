defmodule AnticeilWeb.DocsApiTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.DocsApi

  setup do
    Application.put_env(:anticeil_chat_api, :docs_http_options, plug: {Req.Test, __MODULE__})

    on_exit(fn ->
      Application.delete_env(:anticeil_chat_api, :docs_http_options)
    end)

    :ok
  end

  test "reads a document as plain text" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_google_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "GET"
      assert conn.request_path == "/v1/documents/doc-1"
      assert Plug.Conn.get_req_header(conn, "authorization") == ["Bearer google-token"]

      Req.Test.json(conn, %{
        "documentId" => "doc-1",
        "title" => "Notulen",
        "revisionId" => "rev-1",
        "body" => %{
          "content" => [
            %{
              "paragraph" => %{
                "elements" => [%{"textRun" => %{"content" => "Agenda rapat\n"}}]
              }
            },
            %{
              "paragraph" => %{
                "elements" => [%{"textRun" => %{"content" => "1. Anggaran\n"}}]
              }
            }
          ]
        }
      })
    end)

    assert {:ok, document} = DocsApi.get_document(user_id, "doc-1")
    assert document["title"] == "Notulen"
    assert document["content"] == "Agenda rapat\n1. Anggaran\n"
  end

  test "creates a document" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_google_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "POST"
      assert conn.request_path == "/v1/documents"

      {:ok, raw, conn} = Plug.Conn.read_body(conn)
      assert Jason.decode!(raw) == %{"title" => "Ringkasan"}

      Req.Test.json(conn, %{"documentId" => "doc-new", "title" => "Ringkasan"})
    end)

    assert {:ok, document} = DocsApi.create_document(user_id, "Ringkasan")
    assert document["documentId"] == "doc-new"
  end

  test "appends text at the end of the document" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_google_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "POST"
      assert conn.request_path == "/v1/documents/doc-1:batchUpdate"

      {:ok, raw, conn} = Plug.Conn.read_body(conn)
      request = Jason.decode!(raw)["requests"] |> hd() |> Map.get("insertText")
      assert request["text"] == "Tambahan catatan"
      assert request["endOfSegmentLocation"] == %{"segmentId" => ""}

      Req.Test.json(conn, %{"documentId" => "doc-1", "replies" => [%{}]})
    end)

    assert {:ok, result} = DocsApi.append_text(user_id, "doc-1", "Tambahan catatan")
    assert result["appendedChars"] == 16
  end

  test "replaces text and counts occurrences" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_google_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      {:ok, raw, conn} = Plug.Conn.read_body(conn)
      requests = Jason.decode!(raw)["requests"]

      assert requests |> hd() |> get_in(["replaceAllText", "containsText", "text"]) == "lama"

      Req.Test.json(conn, %{
        "documentId" => "doc-1",
        "replies" => [%{"replaceAllText" => %{"occurrencesChanged" => 3}}]
      })
    end)

    assert {:ok, result} = DocsApi.replace_text(user_id, "doc-1", "lama", "baru")
    assert result["occurrencesChanged"] == 3
  end

  test "returns not_connected without a Google credential" do
    assert {:error, :not_connected} = DocsApi.get_document("u_without_google", "doc-1")
  end

  defp seed_google_connector(user_id) do
    Kv.set("drive_connector_#{user_id}", %{
      "accessToken" => "google-token",
      "refreshToken" => "refresh-token",
      "expiresAt" => System.system_time(:millisecond) + 3_600_000,
      "accountName" => "user@example.com"
    })
  end
end
