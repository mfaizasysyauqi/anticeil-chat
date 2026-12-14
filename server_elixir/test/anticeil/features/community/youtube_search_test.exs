defmodule Anticeil.Features.Community.YouTubeSearchTest do
  use ExUnit.Case, async: false

  alias Anticeil.Features.Community.YouTubeSearch

  defp html_with(data) do
    "<html><script>var ytInitialData = #{Jason.encode!(data)};</script></html>"
  end

  test "ekstraksi item YouTube dijalankan oleh engine Rust" do
    html =
      html_with(%{
        "contents" => %{
          "twoColumnSearchResultsRenderer" => %{
            "primaryContents" => %{
              "sectionListRenderer" => %{
                "contents" => [
                  %{
                    "itemSectionRenderer" => %{
                      "contents" => [
                        %{
                          "videoRenderer" => %{
                            "videoId" => "abc123",
                            "title" => %{"runs" => [%{"text" => "Lagu Contoh"}]},
                            "ownerText" => %{"runs" => [%{"text" => "Channel Contoh"}]}
                          }
                        }
                      ]
                    }
                  }
                ]
              }
            }
          }
        }
      })

    assert [item] = YouTubeSearch.extract_items(html)
    assert item["id"] == "abc123"
    assert item["title"] == "Lagu Contoh"
    assert item["channel"] == "Channel Contoh"
    assert item["thumbnail"] == "https://i.ytimg.com/vi/abc123/hqdefault.jpg"
  end

  test "HTML tanpa ytInitialData mengembalikan daftar kosong" do
    assert YouTubeSearch.extract_items("<html>kosong</html>") == []
  end
end
