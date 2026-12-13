defmodule Anticeil.Features.Connectors.Data.Clients.TwitchClient do
  alias Anticeil.Config.Env

  @authorize_url "https://id.twitch.tv/oauth2/authorize"
  @token_url "https://id.twitch.tv/oauth2/token"
  @helix_url "https://api.twitch.tv/helix"

  def authorize_url(state, redirect_uri) do
    query =
      URI.encode_query(%{
        "client_id" => Env.twitch_client_id(),
        "redirect_uri" => redirect_uri,
        "response_type" => "code",
        "state" => state
      })

    "#{@authorize_url}?#{query}"
  end

  def exchange_oauth_code(code, redirect_uri) do
    token =
      request_token(%{
        "client_id" => Env.twitch_client_id(),
        "client_secret" => Env.twitch_client_secret(),
        "code" => code,
        "grant_type" => "authorization_code",
        "redirect_uri" => redirect_uri
      })

    access_token = token["access_token"]

    if access_token in [nil, ""] do
      raise oauth_error(token, "Gagal memperoleh access token Twitch")
    end

    user = fetch_user(access_token)

    %{
      "accessToken" => access_token,
      "refreshToken" => token["refresh_token"],
      "expiresAt" => expires_at(token["expires_in"]),
      "scope" => token["scope"],
      "accountId" => user["id"],
      "accountName" => user["login"],
      "displayName" => user["display_name"] || user["login"],
      "avatarUrl" => user["profile_image_url"],
      "profileUrl" => "https://www.twitch.tv/#{user["login"]}",
      "bio" => user["description"],
      "accountType" => user["broadcaster_type"],
      "createdAt" => user["created_at"]
    }
  end

  def refresh_access_token(refresh_token) do
    token =
      request_token(%{
        "client_id" => Env.twitch_client_id(),
        "client_secret" => Env.twitch_client_secret(),
        "grant_type" => "refresh_token",
        "refresh_token" => refresh_token
      })

    if token["access_token"] in [nil, ""] do
      raise oauth_error(token, "Gagal memperbarui access token Twitch")
    end

    %{
      "accessToken" => token["access_token"],
      "refreshToken" => token["refresh_token"] || refresh_token,
      "expiresAt" => expires_at(token["expires_in"]),
      "scope" => token["scope"]
    }
  end

  def fetch_user(access_token) do
    response = Req.get!("#{@helix_url}/users", headers: helix_headers(access_token))
    payload = response.body || %{}

    user =
      if is_map(payload),
        do: payload |> Map.get("data", []) |> List.wrap() |> List.first(),
        else: nil

    if response.status >= 400 or not is_map(user) or user["login"] in [nil, ""] do
      raise oauth_error(payload, "Gagal membaca profil Twitch")
    end

    user
  end

  defp request_token(fields) do
    response = Req.post!(@token_url, form: fields)
    body = response.body || %{}

    if response.status >= 400 or not is_map(body) do
      raise oauth_error(body, "Twitch OAuth token exchange failed")
    end

    body
  end

  defp helix_headers(access_token) do
    [
      {"authorization", "Bearer #{access_token}"},
      {"client-id", Env.twitch_client_id()}
    ]
  end

  defp expires_at(expires_in) when is_number(expires_in),
    do: System.system_time(:millisecond) + trunc(expires_in) * 1000

  defp expires_at(_), do: nil

  defp oauth_error(payload, fallback) when is_map(payload) do
    payload["message"] || payload["error_description"] || payload["error"] || fallback
  end

  defp oauth_error(_, fallback), do: fallback
end
