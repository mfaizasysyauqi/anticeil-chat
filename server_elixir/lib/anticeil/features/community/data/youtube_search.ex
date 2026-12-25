defmodule Anticeil.Features.Community.YouTubeSearch do
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Shared.Compute.RustBridge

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
          query != "" and page > 1 ->
            suffix = Enum.at(@search_page_suffixes, rem(page - 1, length(@search_page_suffixes)))
            if suffix == "", do: query, else: "#{query} #{suffix}"

          query != "" ->
            query

          page > 1 ->
            Enum.at(@discovery_queries, rem(page - 2, length(@discovery_queries)))

          category != "" ->
            category

          true ->
            ""
        end

      fetch_and_extract(effective_query, page, cache_key, cached)
    end
  end

  defp fetch_and_extract(effective_query, page, cache_key, cached) do
    fallback_items = if is_map(cached), do: sanitize_items(cached["items"] || []), else: []

    items =
      case sanitize_items(scrape_items(effective_query)) do
        [] -> fallback_items
        scraped -> scraped
      end

    items =
      if length(items) < 5 and effective_query != "" do
        merge_unique(items, scrape_items(effective_query <> " official"))
      else
        sanitize_items(items)
      end

    if items != [] do
      State.update(:yt_scrape_cache, fn existing ->
        existing = if is_map(existing), do: existing, else: %{}

        existing
        |> Map.put(cache_key, %{
          "timestamp" => System.system_time(:millisecond),
          "items" => items
        })
        |> prune_cache()
      end)
    end

    {:ok, %{items: items, page: page, hasMore: items != [] and page < 10}}
  end

  defp scrape_items(query) do
    search_url =
      if query != "" do
        "https://www.youtube.com/results?search_query=#{URI.encode_www_form(query)}"
      else
        "https://www.youtube.com/feed/trending"
      end

    case Req.get(search_url,
           headers: [
             {"user-agent",
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"},
             {"accept-language", "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7"},
             {"accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"}
           ],
           receive_timeout: 15_000,
           retry: false
         ) do
      {:ok, %{status: status, body: html}} when status < 400 ->
        extract_items(to_string(html)) || []

      _ ->
        []
    end
  end

  defp merge_unique(primary, extra) do
    primary = sanitize_items(primary)
    extra = sanitize_items(extra)
    seen = MapSet.new(primary, & &1["id"])

    extra
    |> Enum.reject(&MapSet.member?(seen, &1["id"]))
    |> Enum.reduce(primary, fn item, acc -> acc ++ [item] end)
  end

  def extract_items(html) do
    try do
      case RustBridge.compute(
             "community.youtube_extract",
             %{"html" => to_string(html)},
             timeout: 20_000
           ) do
        {:ok, %{"items" => items}} when is_list(items) -> sanitize_items(items)
        _ -> nil
      end
    catch
      :exit, _ -> nil
    end
  end

  defp sanitize_items(items) when is_list(items) do
    items
    |> Enum.filter(fn
      %{"id" => id, "title" => title} when is_binary(id) and is_binary(title) ->
        String.trim(id) != "" and String.trim(title) != ""

      _ ->
        false
    end)
    |> Enum.uniq_by(& &1["id"])
  end

  defp sanitize_items(_), do: []

  defp prune_cache(cache) when is_map(cache) do
    max_entries = 80

    if map_size(cache) <= max_entries do
      cache
    else
      cache
      |> Enum.sort_by(fn {_k, v} -> to_int((v || %{})["timestamp"], 0) end, :desc)
      |> Enum.take(max_entries)
      |> Map.new()
    end
  end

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
