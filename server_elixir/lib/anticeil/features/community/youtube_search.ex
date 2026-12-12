defmodule AnticeilChatApi.Features.Community.YouTubeSearch do
  alias AnticeilChatApi.Features.Community.Engine.State

  @discovery_queries [
    "trending music videos",
    "popular gaming highlights",
    "lofi hip hop beats live",
    "indonesian trending music",
    "tech review documentary",
    "anime ost live concert",
    "street food travel vlog",
    "acoustic chill playlist"
  ]

  @search_page_suffixes ["", "official", "live", "mix", "full", "highlights"]

  def search(raw_query, raw_category \\ "", raw_page \\ 1) do
    query = raw_query |> to_string() |> String.trim()
    category = raw_category |> to_string() |> String.trim()
    page = raw_page |> to_int(1) |> max(1)

    cache_key =
      "#{if query != "", do: "q:#{String.downcase(query)}", else: "cat:#{if category == "", do: "trending", else: category}"}:p:#{page}"

    cache =
      case State.get(:yt_scrape_cache) do
        %{} = map -> map
        _ -> %{}
      end

    cached = cache[cache_key]
    now = System.system_time(:millisecond)

    if is_map(cached) and now - to_int(cached["timestamp"], 0) < 30 * 60 * 1000 do
      items = cached["items"] || []
      {:ok, %{items: items, page: page, hasMore: items != []}}
    else
      effective_query =
        cond do
          query == "" and page > 1 ->
            Enum.at(@discovery_queries, rem(page - 2, length(@discovery_queries)))

          query != "" and page > 1 ->
            suffix = Enum.at(@search_page_suffixes, rem(page - 1, length(@search_page_suffixes)))
            if suffix == "", do: query, else: "#{query} #{suffix}"

          true ->
            query
        end

      fetch_and_extract(effective_query, page, cache_key, cached)
    end
  end

  defp fetch_and_extract(effective_query, page, cache_key, cached) do
    search_url =
      if effective_query != "" do
        "https://www.youtube.com/results?search_query=#{URI.encode_www_form(effective_query)}"
      else
        "https://www.youtube.com/feed/trending"
      end

    fallback_items = if is_map(cached), do: cached["items"] || [], else: []

    case Req.get(search_url,
           headers: [
             {"user-agent",
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"},
             {"accept-language", "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7"},
             {"accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"}
           ],
           receive_timeout: 6500,
           retry: false
         ) do
      {:ok, %{status: status, body: html}} when status < 400 ->
        case Regex.run(~r/ytInitialData\s*=\s*(\{.+?\});<\/script>/, to_string(html)) do
          [_, json_string] ->
            case Jason.decode(json_string) do
              {:ok, json} ->
                items = extract_search_items(json)
                items = if items == [], do: extract_trending_items(json), else: items
                limited = Enum.take(items, 16)

                if limited != [] do
                  State.update(:yt_scrape_cache, fn existing ->
                    existing = if is_map(existing), do: existing, else: %{}

                    Map.put(existing, cache_key, %{
                      "timestamp" => System.system_time(:millisecond),
                      "items" => limited
                    })
                  end)
                end

                {:ok, %{items: limited, page: page, hasMore: limited != [] and page < 10}}

              _ ->
                {:ok, %{items: fallback_items, page: page, hasMore: false}}
            end

          _ ->
            {:ok, %{items: fallback_items, page: page, hasMore: false}}
        end

      _ ->
        {:ok, %{items: fallback_items, page: page, hasMore: false}}
    end
  end

  def extract_search_items(json) when is_map(json) do
    json
    |> get_in_safe([
      "contents",
      "twoColumnSearchResultsRenderer",
      "primaryContents",
      "sectionListRenderer",
      "contents"
    ])
    |> List.wrap()
    |> Enum.flat_map(fn section ->
      section
      |> get_in_safe(["itemSectionRenderer", "contents"])
      |> List.wrap()
      |> Enum.flat_map(fn item ->
        video = item["videoRenderer"]
        if is_map(video) and video["videoId"], do: [map_video(video)], else: []
      end)
    end)
  end

  def extract_search_items(_), do: []

  def extract_trending_items(json) when is_map(json) do
    json
    |> get_in_safe(["contents", "twoColumnBrowseResultsRenderer", "tabs"])
    |> List.wrap()
    |> Enum.flat_map(fn tab ->
      tab
      |> get_in_safe(["tabRenderer", "content", "sectionListRenderer", "contents"])
      |> List.wrap()
      |> Enum.flat_map(fn section ->
        section
        |> get_in_safe([
          "itemSectionRenderer",
          "contents",
          0,
          "shelfRenderer",
          "content",
          "expandedShelfContentsRenderer",
          "items"
        ])
        |> List.wrap()
        |> Enum.flat_map(fn item ->
          video = item["videoRenderer"]
          if is_map(video) and video["videoId"], do: [map_video(video)], else: []
        end)
      end)
    end)
  end

  def extract_trending_items(_), do: []

  defp map_video(video) do
    thumbnails = get_in_safe(video, ["thumbnail", "thumbnails"]) || []

    thumbnail =
      List.wrap(thumbnails) |> List.last() |> then(&(&1 && &1["url"])) ||
        "https://i.ytimg.com/vi/#{video["videoId"]}/hqdefault.jpg"

    %{
      "id" => video["videoId"],
      "title" => get_in_safe(video, ["title", "runs", 0, "text"]) || "YouTube Video",
      "channel" => get_in_safe(video, ["ownerText", "runs", 0, "text"]) || "YouTube",
      "duration" => get_in_safe(video, ["lengthText", "simpleText"]) || "",
      "views" => get_in_safe(video, ["viewCountText", "simpleText"]) || "",
      "uploadedAt" => get_in_safe(video, ["publishedTimeText", "simpleText"]) || "",
      "thumbnail" => thumbnail
    }
  end

  defp get_in_safe(data, keys) do
    Enum.reduce_while(keys, data, fn key, acc ->
      case fetch(acc, key) do
        {:ok, value} -> {:cont, value}
        :error -> {:halt, nil}
      end
    end)
  end

  defp fetch(map, key) when is_map(map) do
    case Map.fetch(map, key) do
      {:ok, value} -> {:ok, value}
      :error -> :error
    end
  end

  defp fetch(list, key) when is_list(list) and is_integer(key) do
    case Enum.fetch(list, key) do
      {:ok, value} -> {:ok, value}
      :error -> :error
    end
  end

  defp fetch(_, _), do: :error

  defp to_int(nil, default), do: default
  defp to_int(value, _default) when is_integer(value), do: value

  defp to_int(value, default) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> default
    end
  end

  defp to_int(_, default), do: default
end
