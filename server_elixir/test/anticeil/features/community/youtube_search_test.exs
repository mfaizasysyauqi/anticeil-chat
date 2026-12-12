defmodule AnticeilChatApi.Features.Community.YouTubeSearchTest do
  use ExUnit.Case, async: false

  alias AnticeilChatApi.Features.Community.YouTubeSearch
  alias AnticeilChatApi.Features.Community.Engine.State

  test "fresh cache entries are returned without hitting the network" do
    State.put(:yt_scrape_cache, %{
      "q:lofi:p:1" => %{
        "timestamp" => System.system_time(:millisecond),
        "items" => [%{"id" => "cached_video", "title" => "Cached"}]
      }
    })

    assert {:ok, result} = YouTubeSearch.search("lofi", "", 1)
    assert result.items == [%{"id" => "cached_video", "title" => "Cached"}]
    assert result.page == 1
    assert result.hasMore == true
  end

  test "search result json is extracted into video items" do
    json = %{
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
                          "title" => %{"runs" => [%{"text" => "Judul Video"}]},
                          "ownerText" => %{"runs" => [%{"text" => "Channel X"}]},
                          "lengthText" => %{"simpleText" => "10:00"},
                          "viewCountText" => %{"simpleText" => "1K views"},
                          "publishedTimeText" => %{"simpleText" => "1 day ago"},
                          "thumbnail" => %{
                            "thumbnails" => [
                              %{"url" => "https://img/small.jpg"},
                              %{"url" => "https://img/large.jpg"}
                            ]
                          }
                        }
                      },
                      %{"videoRenderer" => %{"title" => %{"runs" => [%{"text" => "Tanpa ID"}]}}}
                    ]
                  }
                }
              ]
            }
          }
        }
      }
    }

    assert [item] = YouTubeSearch.extract_search_items(json)
    assert item["id"] == "abc123"
    assert item["title"] == "Judul Video"
    assert item["channel"] == "Channel X"
    assert item["duration"] == "10:00"
    assert item["thumbnail"] == "https://img/large.jpg"

    assert YouTubeSearch.extract_search_items(%{}) == []
  end

  test "trending json is extracted and thumbnails fall back to ytimg" do
    json = %{
      "contents" => %{
        "twoColumnBrowseResultsRenderer" => %{
          "tabs" => [
            %{
              "tabRenderer" => %{
                "content" => %{
                  "sectionListRenderer" => %{
                    "contents" => [
                      %{
                        "itemSectionRenderer" => %{
                          "contents" => [
                            %{
                              "shelfRenderer" => %{
                                "content" => %{
                                  "expandedShelfContentsRenderer" => %{
                                    "items" => [
                                      %{
                                        "videoRenderer" => %{
                                          "videoId" => "trend1",
                                          "title" => %{"runs" => [%{"text" => "Trending"}]}
                                        }
                                      }
                                    ]
                                  }
                                }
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
          ]
        }
      }
    }

    assert [item] = YouTubeSearch.extract_trending_items(json)
    assert item["id"] == "trend1"
    assert item["thumbnail"] == "https://i.ytimg.com/vi/trend1/hqdefault.jpg"
  end
end
