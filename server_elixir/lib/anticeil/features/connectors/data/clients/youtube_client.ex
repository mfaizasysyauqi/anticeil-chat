defmodule Anticeil.Features.Connectors.Data.Clients.YouTubeClient do
  alias Anticeil.Config.Env

  @authorize_url "https://accounts.google.com/o/oauth2/v2/auth"
  @token_url "https://oauth2.googleapis.com/token"
  @channels_url "https://www.googleapis.com/youtube/v3/channels"
  @scope "https://www.googleapis.com/auth/youtube.readonly"

  def authorize_url(state, redirect_uri) do
    query =
      URI.encode_query(%{
        "client_id" => Env.youtube_client_id(),
        "redirect_uri" => redirect_uri,
        "response_type" => "code",
        "scope" => @scope,
        "access_type" => "offline",
        "include_granted_scopes" => "true",
        "prompt" => "consent",
        "state" => state
      })

    "#{@authorize_url}?#{query}"
  end

  def exchange_oauth_code(code, redirect_uri) do
    token =
      request_token(%{
        "client_id" => Env.youtube_client_id(),
        "client_secret" => Env.youtube_client_secret(),
        "code" => code,
        "grant_type" => "authorization_code",
        "redirect_uri" => redirect_uri
      })

    access_token = token["access_token"]

    if access_token in [nil, ""] do
      raise oauth_error(token, "Gagal memperoleh access token YouTube")
    end

    channel = fetch_channel(access_token)
    snippet = Map.get(channel, "snippet", %{})
    statistics = Map.get(channel, "statistics", %{})
    channel_id = channel["id"]

    handle =
      snippet["customUrl"]
      |> to_string()
      |> String.trim()
      |> String.trim_leading("@")

    {account_name, profile_url} =
      if handle == "" do
        {channel_id, "https://www.youtube.com/channel/#{channel_id}"}
      else
        {"@#{handle}", "https://www.youtube.com/@#{handle}"}
      end

    thumbnails = if is_map(snippet["thumbnails"]), do: snippet["thumbnails"], else: %{}

    avatar =
      get_in(thumbnails, ["high", "url"]) || get_in(thumbnails, ["medium", "url"]) ||
        get_in(thumbnails, ["default", "url"])

    %{
      "accessToken" => access_token,
      "refreshToken" => token["refresh_token"],
      "expiresAt" => expires_at(token["expires_in"]),
      "scope" => token["scope"] || @scope,
      "accountId" => channel_id,
      "accountName" => account_name,
      "displayName" => snippet["title"] || account_name,
      "avatarUrl" => avatar,
      "profileUrl" => profile_url,
      "bio" => snippet["description"],
      "subscriberCount" => statistics["subscriberCount"],
      "videoCount" => statistics["videoCount"],
      "viewCount" => statistics["viewCount"]
    }
  end

  def refresh_access_token(refresh_token) do
    token =
      request_token(%{
        "client_id" => Env.youtube_client_id(),
        "client_secret" => Env.youtube_client_secret(),
        "grant_type" => "refresh_token",
        "refresh_token" => refresh_token
      })

    if token["access_token"] in [nil, ""] do
      raise oauth_error(token, "Gagal memperbarui access token YouTube")
    end

    %{
      "accessToken" => token["access_token"],
      "refreshToken" => refresh_token,
      "expiresAt" => expires_at(token["expires_in"]),
      "scope" => token["scope"] || @scope
    }
  end

  def fetch_channel(access_token) do
    query = URI.encode_query(%{"part" => "snippet,statistics", "mine" => "true"})

    response =
      Req.get!("#{@channels_url}?#{query}",
        headers: [{"authorization", "Bearer #{access_token}"}]
      )

    payload = response.body || %{}

    channel =
      if is_map(payload),
        do: payload |> Map.get("items", []) |> List.wrap() |> List.first(),
        else: nil

    if response.status >= 400 or not is_map(channel) or channel["id"] in [nil, ""] do
      raise oauth_error(payload, "Gagal membaca channel YouTube")
    end

    channel
  end

  defp request_token(fields) do
    response = Req.post!(@token_url, form: fields)
    body = response.body || %{}

    if response.status >= 400 or not is_map(body) do
      raise oauth_error(body, "YouTube OAuth token exchange failed")
    end

    body
  end

  defp expires_at(expires_in) when is_number(expires_in),
    do: System.system_time(:millisecond) + trunc(expires_in) * 1000

  defp expires_at(_), do: nil

  defp oauth_error(payload, fallback) when is_map(payload) do
    error = payload["error"]

    error_detail =
      cond do
        is_map(error) -> error["message"]
        is_binary(error) -> error
        true -> nil
      end

    payload["error_description"] || error_detail || fallback
  end

  defp oauth_error(_, fallback), do: fallback
end
