defmodule Anticeil.Features.Connectors.Data.Clients.GoogleWorkspaceClient do
  alias Anticeil.Config.Env

  @authorize_url "https://accounts.google.com/o/oauth2/v2/auth"
  @token_url "https://oauth2.googleapis.com/token"
  @userinfo_url "https://www.googleapis.com/oauth2/v3/userinfo"

  def authorize_url(provider, state, redirect_uri) do
    query =
      URI.encode_query(%{
        "client_id" => Env.google_oauth_client_id(),
        "redirect_uri" => redirect_uri,
        "response_type" => "code",
        "scope" => scope(provider),
        "access_type" => "offline",
        "include_granted_scopes" => "true",
        "prompt" => "consent",
        "state" => state
      })

    "#{@authorize_url}?#{query}"
  end

  def exchange_oauth_code(provider, code, redirect_uri) do
    response =
      Req.post!(@token_url,
        form: %{
          "client_id" => Env.google_oauth_client_id(),
          "client_secret" => Env.google_oauth_client_secret(),
          "code" => code,
          "grant_type" => "authorization_code",
          "redirect_uri" => redirect_uri
        }
      )

    token = response.body || %{}
    access_token = if is_map(token), do: token["access_token"]

    if response.status >= 400 or access_token in [nil, ""] do
      raise oauth_error(token, "Gagal memperoleh access token #{platform_name(provider)}")
    end

    identity = fetch_identity(access_token)
    account_name = identity["email"] || identity["name"] || platform_name(provider)

    %{
      "accessToken" => access_token,
      "refreshToken" => token["refresh_token"],
      "expiresAt" => expires_at(token["expires_in"]),
      "scope" => token["scope"] || scope(provider),
      "accountId" => identity["sub"],
      "accountName" => account_name,
      "displayName" => identity["name"] || account_name,
      "avatarUrl" => identity["picture"],
      "profileUrl" => profile_url(provider),
      "bio" => nil
    }
  end

  def fetch_identity(access_token) do
    response =
      Req.get!(@userinfo_url, headers: [{"authorization", "Bearer #{access_token}"}])

    body = response.body || %{}

    if response.status >= 400 or not is_map(body) do
      raise oauth_error(body, "Gagal membaca identitas akun Google")
    end

    body
  end

  def refresh_access_token(refresh_token) do
    response =
      Req.post!(@token_url,
        form: %{
          "client_id" => Env.google_oauth_client_id(),
          "client_secret" => Env.google_oauth_client_secret(),
          "grant_type" => "refresh_token",
          "refresh_token" => refresh_token
        }
      )

    token = response.body || %{}
    access_token = if is_map(token), do: token["access_token"]

    if response.status >= 400 or access_token in [nil, ""] do
      raise oauth_error(token, "Gagal memperbarui access token Google")
    end

    %{
      "accessToken" => access_token,
      "refreshToken" => refresh_token,
      "expiresAt" => expires_at(token["expires_in"]),
      "scope" => token["scope"]
    }
  end

  def scope("gmail"),
    do: "openid email profile https://www.googleapis.com/auth/gmail.readonly"

  def scope("drive"),
    do:
      "openid email profile https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/documents https://www.googleapis.com/auth/presentations"

  def scope("calendar"),
    do: "openid email profile https://www.googleapis.com/auth/calendar.events"

  def scope(_provider), do: "openid email profile"

  def platform_name("gmail"), do: "Gmail"
  def platform_name("drive"), do: "Google Drive"
  def platform_name("calendar"), do: "Google Calendar"
  def platform_name(_provider), do: "Google"

  defp profile_url("gmail"), do: "https://mail.google.com"
  defp profile_url("drive"), do: "https://drive.google.com"
  defp profile_url("calendar"), do: "https://calendar.google.com"
  defp profile_url(_provider), do: "https://accounts.google.com"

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
