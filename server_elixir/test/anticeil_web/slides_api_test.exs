defmodule AnticeilWeb.SlidesApiTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.SlidesApi

  setup do
    Application.put_env(:anticeil_chat_api, :slides_http_options, plug: {Req.Test, __MODULE__})

    on_exit(fn ->
      Application.delete_env(:anticeil_chat_api, :slides_http_options)
    end)

    :ok
  end

  test "reads a presentation with text per slide" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_google_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "GET"
      assert conn.request_path == "/v1/presentations/pres-1"

      Req.Test.json(conn, %{
        "presentationId" => "pres-1",
        "title" => "Deck Interview",
        "slides" => [
          %{
            "objectId" => "slide-1",
            "pageElements" => [
              %{
                "shape" => %{
                  "text" => %{"textElements" => [%{"textRun" => %{"content" => "Perkenalan"}}]}
                }
              }
            ]
          },
          %{
            "objectId" => "slide-2",
            "pageElements" => [
              %{
                "shape" => %{
                  "text" => %{"textElements" => [%{"textRun" => %{"content" => "Studi Kasus"}}]}
                }
              }
            ]
          }
        ]
      })
    end)

    assert {:ok, presentation} = SlidesApi.get_presentation(user_id, "pres-1")
    assert presentation["title"] == "Deck Interview"
    assert presentation["slideCount"] == 2
    assert Enum.map(presentation["slides"], & &1["text"]) == ["Perkenalan", "Studi Kasus"]
  end

  test "creates a presentation" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_google_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "POST"
      assert conn.request_path == "/v1/presentations"

      {:ok, raw, conn} = Plug.Conn.read_body(conn)
      assert Jason.decode!(raw) == %{"title" => "Deck Baru"}

      Req.Test.json(conn, %{"presentationId" => "pres-new", "title" => "Deck Baru"})
    end)

    assert {:ok, presentation} = SlidesApi.create_presentation(user_id, "Deck Baru")
    assert presentation["presentationId"] == "pres-new"
  end

  test "adds a slide and fills the title and body placeholders" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_google_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      case {conn.method, conn.request_path} do
        {"POST", "/v1/presentations/pres-1:batchUpdate"} ->
          {:ok, raw, conn} = Plug.Conn.read_body(conn)
          requests = Jason.decode!(raw)["requests"]

          if Enum.any?(requests, &is_map(&1["createSlide"])) do
            Req.Test.json(conn, %{
              "replies" => [%{"createSlide" => %{"objectId" => "slide-new"}}]
            })
          else
            send(self(), {:text_requests, requests})
            Req.Test.json(conn, %{"replies" => []})
          end

        {"GET", "/v1/presentations/pres-1"} ->
          Req.Test.json(conn, %{
            "presentationId" => "pres-1",
            "slides" => [
              %{
                "objectId" => "slide-new",
                "pageElements" => [
                  %{"objectId" => "title-shape", "placeholder" => %{"type" => "TITLE"}},
                  %{"objectId" => "body-shape", "placeholder" => %{"type" => "BODY"}}
                ]
              }
            ]
          })
      end
    end)

    assert {:ok, result} = SlidesApi.add_slide(user_id, "pres-1", "Judul Slide", "Isi slide")
    assert result["slideId"] == "slide-new"

    assert_received {:text_requests, requests}
    assert Enum.any?(requests, &(&1["insertText"]["objectId"] == "title-shape"))
    assert Enum.any?(requests, &(&1["insertText"]["objectId"] == "body-shape"))
  end

  test "returns not_connected without a Google credential" do
    assert {:error, :not_connected} = SlidesApi.get_presentation("u_without_google", "pres-1")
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
