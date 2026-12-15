defmodule AnticeilWeb.YouTubeApiTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.YouTubeApi

  setup do
    Application.put_env(:anticeil_chat_api, :youtube_http_options, plug: {Req.Test, __MODULE__})

    on_exit(fn ->
      Application.delete_env(:anticeil_chat_api, :youtube_http_options)
    end)

    :ok
  end

  test "reads the connected channel profile" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_youtube_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "GET"
      assert conn.request_path == "/youtube/v3/channels"
      assert conn.query_string =~ "mine=true"
      assert Plug.Conn.get_req_header(conn, "authorization") == ["Bearer youtube-token"]

      Req.Test.json(conn, %{
        "items" => [
          %{
            "id" => "UC123",
            "snippet" => %{"title" => "Anticeil", "customUrl" => "@anticeil"},
            "statistics" => %{
              "subscriberCount" => "1200",
              "videoCount" => "42",
              "viewCount" => "98000"
            }
          }
        ]
      })
    end)

    assert {:ok, channel} = YouTubeApi.channel_info(user_id)
    assert channel["title"] == "Anticeil"
    assert channel["subscribers"] == "1200"
    assert channel["url"] == "https://www.youtube.com/@anticeil"
  end

  test "lists the latest uploads through the uploads playlist" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_youtube_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      case conn.request_path do
        "/youtube/v3/channels" ->
          Req.Test.json(conn, %{
            "items" => [
              %{"contentDetails" => %{"relatedPlaylists" => %{"uploads" => "UU123"}}}
            ]
          })

        "/youtube/v3/playlistItems" ->
          assert conn.query_string =~ "playlistId=UU123"

          Req.Test.json(conn, %{
            "items" => [
              %{
                "snippet" => %{
                  "title" => "Live Dub Interview",
                  "publishedAt" => "2026-12-14T10:00:00Z"
                },
                "contentDetails" => %{"videoId" => "vid-1"}
              }
            ]
          })
      end
    end)

    assert {:ok, [video]} = YouTubeApi.list_videos(user_id, %{"maxResults" => 5})
    assert video["videoId"] == "vid-1"
    assert video["title"] == "Live Dub Interview"
  end

  test "searches videos with the query" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_youtube_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.request_path == "/youtube/v3/search"
      assert conn.query_string =~ "q=interview"

      Req.Test.json(conn, %{
        "items" => [
          %{
            "id" => %{"videoId" => "search-1"},
            "snippet" => %{
              "title" => "Cara Lolos Interview",
              "channelTitle" => "Anticeil",
              "publishedAt" => "2026-12-01T00:00:00Z"
            }
          }
        ]
      })
    end)

    assert {:ok, [video]} = YouTubeApi.search_videos(user_id, "interview")
    assert video["videoId"] == "search-1"
    assert video["channel"] == "Anticeil"
  end

  test "reads comments for a video" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_youtube_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.request_path == "/youtube/v3/commentThreads"
      assert conn.query_string =~ "videoId=vid-1"

      Req.Test.json(conn, %{
        "items" => [
          %{
            "snippet" => %{
              "topLevelComment" => %{
                "snippet" => %{
                  "authorDisplayName" => "Budi",
                  "textDisplay" => "Mantap!",
                  "likeCount" => 3,
                  "publishedAt" => "2026-12-10T00:00:00Z"
                }
              }
            }
          }
        ]
      })
    end)

    assert {:ok, [comment]} = YouTubeApi.list_comments(user_id, "vid-1")
    assert comment["author"] == "Budi"
    assert comment["text"] == "Mantap!"
  end

  test "returns not_connected without a YouTube credential" do
    assert {:error, :not_connected} = YouTubeApi.channel_info("u_without_youtube")
  end

  test "maps 401 responses to invalid_token" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_youtube_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      conn
      |> Plug.Conn.put_status(401)
      |> Req.Test.json(%{"error" => %{"message" => "Invalid Credentials"}})
    end)

    assert {:error, :invalid_token} = YouTubeApi.channel_info(user_id)
  end

  defp seed_youtube_connector(user_id) do
    Kv.set("youtube_connector_#{user_id}", %{
      "accessToken" => "youtube-token",
      "refreshToken" => "refresh-token",
      "expiresAt" => System.system_time(:millisecond) + 3_600_000,
      "accountName" => "@anticeil"
    })
  end
end
