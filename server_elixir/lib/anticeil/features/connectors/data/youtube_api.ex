defmodule Anticeil.Features.Connectors.Data.YouTubeApi do
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.Clients.YouTubeClient

  @default_base_url "https://www.googleapis.com/youtube/v3"
  @default_max_results 10

  def channel_info(user_id) do
    with {:ok, token} <- access_token(user_id),
         {:ok, body} <-
           get(token, "/channels", %{"part" => "snippet,statistics", "mine" => "true"}) do
      case List.wrap(body["items"]) do
        [channel | _] -> {:ok, normalize_channel(channel)}
        [] -> {:error, "Kanal YouTube tidak ditemukan untuk akun ini."}
      end
    end
  end

  def list_videos(user_id, params \\ %{}) do
    with {:ok, token} <- access_token(user_id),
         {:ok, channel_body} <-
           get(token, "/channels", %{"part" => "contentDetails", "mine" => "true"}),
         %{"contentDetails" => %{"relatedPlaylists" => %{"uploads" => uploads}}} <-
           channel_body["items"] |> List.wrap() |> List.first(),
         {:ok, body} <-
           get(token, "/playlistItems", %{
             "part" => "snippet,contentDetails",
             "playlistId" => uploads,
             "maxResults" => max_results(params)
           }) do
      {:ok, body |> Map.get("items", []) |> List.wrap() |> Enum.map(&normalize_playlist_item/1)}
    else
      {:error, _} = error -> error
      _ -> {:error, "Kanal atau playlist uploads YouTube tidak ditemukan."}
    end
  end

  def video_stats(user_id, video_ids) do
    ids =
      video_ids
      |> to_string()
      |> String.split(",", trim: true)
      |> Enum.map(&String.trim/1)
      |> Enum.reject(&(&1 == ""))

    if ids == [] do
      {:error, "videoIds wajib diisi (pisahkan dengan koma)."}
    else
      with {:ok, token} <- access_token(user_id),
           {:ok, body} <-
             get(token, "/videos", %{
               "part" => "snippet,statistics",
               "id" => Enum.join(ids, ",")
             }) do
        {:ok, body |> Map.get("items", []) |> List.wrap() |> Enum.map(&normalize_video/1)}
      end
    end
  end

  def search_videos(user_id, query, params \\ %{}) do
    query = trimmed(query)

    if query == nil do
      {:error, "query wajib diisi."}
    else
      with {:ok, token} <- access_token(user_id),
           {:ok, body} <-
             get(token, "/search", %{
               "part" => "snippet",
               "q" => query,
               "type" => "video",
               "maxResults" => max_results(params)
             }) do
        {:ok, body |> Map.get("items", []) |> List.wrap() |> Enum.map(&normalize_search_item/1)}
      end
    end
  end

  def list_comments(user_id, video_id, params \\ %{}) do
    video_id = video_id |> to_string() |> String.trim()

    if video_id == "" do
      {:error, "videoId wajib diisi."}
    else
      with {:ok, token} <- access_token(user_id),
           {:ok, body} <-
             get(token, "/commentThreads", %{
               "part" => "snippet",
               "videoId" => video_id,
               "order" => "relevance",
               "maxResults" => max_results(params)
             }) do
        comments =
          body
          |> Map.get("items", [])
          |> List.wrap()
          |> Enum.map(fn item ->
            snippet = get_in(item, ["snippet", "topLevelComment", "snippet"]) || %{}

            %{
              "author" => snippet["authorDisplayName"],
              "text" => snippet["textDisplay"],
              "likeCount" => snippet["likeCount"],
              "publishedAt" => snippet["publishedAt"]
            }
          end)

        {:ok, comments}
      end
    end
  end

  defp access_token(user_id) do
    connector = Kv.get("youtube_connector_#{user_id}", nil)
    token = if is_map(connector), do: connector["accessToken"], else: nil

    cond do
      token in [nil, ""] ->
        {:error, :not_connected}

      refresh_needed?(connector) ->
        refresh(user_id, connector)

      true ->
        {:ok, token}
    end
  end

  defp refresh_needed?(connector) do
    expires_at = connector["expiresAt"]
    not is_number(expires_at) or expires_at <= System.system_time(:millisecond) + 60_000
  end

  defp refresh(user_id, connector) do
    refresh_token = connector["refreshToken"]

    if refresh_token in [nil, ""] do
      {:error, :reconnect_required}
    else
      try do
        token = YouTubeClient.refresh_access_token(refresh_token)

        updated =
          connector
          |> Map.put("accessToken", token["accessToken"])
          |> Map.put("expiresAt", token["expiresAt"])

        Kv.set("youtube_connector_#{user_id}", updated)
        {:ok, updated["accessToken"]}
      rescue
        error -> {:error, Exception.message(error)}
      end
    end
  end

  defp get(token, path, query) do
    options =
      [
        headers: [{"authorization", "Bearer #{token}"}],
        params: query,
        retry: false,
        receive_timeout: 10_000
      ] ++ http_options()

    case Req.get(base_url() <> path, options) do
      {:ok, %{status: status, body: body}} when status in 200..299 and is_map(body) ->
        {:ok, body}

      {:ok, %{status: status, body: body}} ->
        {:error, error_for(status, body)}

      {:error, error} ->
        {:error, Exception.message(error)}
    end
  end

  defp error_for(status, body) do
    message = if is_map(body), do: get_in(body, ["error", "message"]) || "", else: ""

    cond do
      status == 401 ->
        :invalid_token

      status == 403 and String.contains?(String.downcase(message), "insufficient") ->
        :reconnect_required

      true ->
        "YouTube error (#{status}): #{message}"
    end
  end

  defp normalize_channel(channel) do
    snippet = channel["snippet"] || %{}
    stats = channel["statistics"] || %{}
    custom_url = snippet["customUrl"]

    %{
      "id" => channel["id"],
      "title" => snippet["title"],
      "customUrl" => custom_url,
      "subscribers" => stats["subscriberCount"],
      "videos" => stats["videoCount"],
      "views" => stats["viewCount"],
      "url" =>
        if(custom_url in [nil, ""],
          do: "https://www.youtube.com/channel/#{channel["id"]}",
          else: "https://www.youtube.com/#{custom_url}"
        )
    }
  end

  defp normalize_playlist_item(item) do
    snippet = item["snippet"] || %{}

    %{
      "videoId" =>
        get_in(item, ["contentDetails", "videoId"]) || get_in(snippet, ["resourceId", "videoId"]),
      "title" => snippet["title"],
      "publishedAt" => snippet["publishedAt"]
    }
  end

  defp normalize_video(item) do
    snippet = item["snippet"] || %{}
    stats = item["statistics"] || %{}

    %{
      "videoId" => item["id"],
      "title" => snippet["title"],
      "publishedAt" => snippet["publishedAt"],
      "views" => stats["viewCount"],
      "likes" => stats["likeCount"],
      "comments" => stats["commentCount"]
    }
  end

  defp normalize_search_item(item) do
    snippet = item["snippet"] || %{}

    %{
      "videoId" => get_in(item, ["id", "videoId"]),
      "title" => snippet["title"],
      "channel" => snippet["channelTitle"],
      "publishedAt" => snippet["publishedAt"]
    }
  end

  defp max_results(params) do
    value = params["maxResults"]

    if is_number(value),
      do: value |> round() |> max(1) |> min(50),
      else: @default_max_results
  end

  defp trimmed(value) do
    text = value |> to_string() |> String.trim()
    if text == "", do: nil, else: text
  end

  defp base_url do
    Application.get_env(:anticeil_chat_api, :youtube_api_base, @default_base_url)
  end

  defp http_options do
    Application.get_env(:anticeil_chat_api, :youtube_http_options, [])
  end
end
