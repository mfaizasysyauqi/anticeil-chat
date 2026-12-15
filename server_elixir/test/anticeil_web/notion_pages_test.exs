defmodule AnticeilWeb.NotionPagesTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.NotionPages

  setup do
    Application.put_env(:anticeil_chat_api, :notion_http_options, plug: {Req.Test, __MODULE__})

    on_exit(fn ->
      Application.delete_env(:anticeil_chat_api, :notion_http_options)
    end)

    :ok
  end

  test "searches pages with the OAuth connector token" do
    user_id = "u_#{System.unique_integer([:positive])}"

    Kv.set("notion_connector_#{user_id}", %{
      "accessToken" => "notion-oauth-token",
      "accountName" => "Anticeil Workspace"
    })

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "POST"
      assert conn.request_path == "/v1/search"
      assert Plug.Conn.get_req_header(conn, "authorization") == ["Bearer notion-oauth-token"]
      assert Plug.Conn.get_req_header(conn, "notion-version") == ["2022-06-28"]

      Req.Test.json(conn, %{
        "results" => [
          %{
            "object" => "page",
            "id" => "page-1",
            "url" => "https://www.notion.so/page-1",
            "properties" => %{
              "Name" => %{
                "type" => "title",
                "title" => [%{"plain_text" => "Catatan Mingguan"}]
              }
            }
          },
          %{
            "object" => "database",
            "id" => "db-1",
            "title" => [%{"plain_text" => "Database Tugas"}]
          }
        ]
      })
    end)

    assert {:ok, [page, database]} = NotionPages.search(user_id, "mingguan")
    assert page["title"] == "Catatan Mingguan"
    assert database["title"] == "Database Tugas"
  end

  test "creates a page with paragraph blocks from the token store" do
    user_id = "u_#{System.unique_integer([:positive])}"
    Kv.set("app_token_notion_#{user_id}", %{"token" => "notion-manual-token"})

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "POST"
      assert conn.request_path == "/v1/pages"
      assert Plug.Conn.get_req_header(conn, "authorization") == ["Bearer notion-manual-token"]

      {:ok, raw, conn} = Plug.Conn.read_body(conn)
      body = Jason.decode!(raw)

      assert body["parent"] == %{"page_id" => "parent-page"}

      assert body["properties"]["title"]["title"] |> hd() |> get_in(["text", "content"]) ==
               "Ringkasan Rapat"

      assert length(body["children"]) == 2

      Req.Test.json(conn, %{
        "id" => "page-new",
        "url" => "https://www.notion.so/page-new",
        "properties" => %{
          "title" => %{
            "type" => "title",
            "title" => [%{"plain_text" => "Ringkasan Rapat"}]
          }
        }
      })
    end)

    assert {:ok, page} =
             NotionPages.create_page(user_id, %{
               "parentPageId" => "parent-page",
               "title" => "Ringkasan Rapat",
               "content" => "Poin pertama.\n\nPoin kedua."
             })

    assert page["id"] == "page-new"
    assert page["title"] == "Ringkasan Rapat"
  end

  test "reads a page with its block content" do
    user_id = "u_#{System.unique_integer([:positive])}"
    Kv.set("app_token_notion_#{user_id}", %{"token" => "notion-manual-token"})

    Req.Test.stub(__MODULE__, fn conn ->
      case conn.request_path do
        "/v1/pages/page-1" ->
          Req.Test.json(conn, %{
            "id" => "page-1",
            "url" => "https://www.notion.so/page-1",
            "properties" => %{
              "Name" => %{
                "type" => "title",
                "title" => [%{"plain_text" => "Agenda"}]
              }
            }
          })

        "/v1/blocks/page-1/children" ->
          Req.Test.json(conn, %{
            "results" => [
              %{
                "type" => "heading_1",
                "heading_1" => %{"rich_text" => [%{"plain_text" => "Rapat"}]}
              },
              %{
                "type" => "paragraph",
                "paragraph" => %{"rich_text" => [%{"plain_text" => "Isi agenda"}]}
              }
            ]
          })
      end
    end)

    assert {:ok, page} = NotionPages.get_page(user_id, "page-1")
    assert page["title"] == "Agenda"
    assert page["content"] == "# Rapat\nIsi agenda"
  end

  test "returns not_connected without any Notion credential" do
    assert {:error, :not_connected} = NotionPages.search("u_without_notion", "apa saja")
  end

  test "maps Notion auth failures to invalid_token" do
    user_id = "u_#{System.unique_integer([:positive])}"
    Kv.set("app_token_notion_#{user_id}", %{"token" => "expired-token"})

    Req.Test.stub(__MODULE__, fn conn ->
      conn
      |> Plug.Conn.put_status(401)
      |> Req.Test.json(%{"code" => "unauthorized", "message" => "API token is invalid."})
    end)

    assert {:error, :invalid_token} = NotionPages.search(user_id, "apa saja")
  end
end
