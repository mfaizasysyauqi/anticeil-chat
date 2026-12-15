defmodule Anticeil.Features.Connectors.Data.Clients.NotionClient do
  alias Anticeil.Config.Env

  @authorize_url "https://api.notion.com/v1/oauth/authorize"
  @token_url "https://api.notion.com/v1/oauth/token"

  def authorize_url(state, redirect_uri) do
    query =
      URI.encode_query(%{
        "client_id" => Env.notion_client_id(),
        "response_type" => "code",
        "owner" => "user",
        "redirect_uri" => redirect_uri,
        "state" => state
      })

    "#{@authorize_url}?#{query}"
  end

  def exchange_oauth_code(code, redirect_uri) do
    response =
      Req.post!(@token_url,
        headers: [
          {"authorization", "Basic #{basic_auth()}"},
          {"content-type", "application/json"}
        ],
        json: %{
          "grant_type" => "authorization_code",
          "code" => code,
          "redirect_uri" => redirect_uri
        }
      )

    body = response.body || %{}
    access_token = if is_map(body), do: body["access_token"]

    if response.status >= 400 or access_token in [nil, ""] do
      raise oauth_error(body, "Gagal memperoleh access token Notion")
    end

    workspace_name = body["workspace_name"] || "Notion Workspace"

    %{
      "accessToken" => access_token,
      "refreshToken" => body["refresh_token"],
      "accountId" => body["bot_id"],
      "accountName" => workspace_name,
      "displayName" => workspace_name,
      "avatarUrl" => body["workspace_icon"],
      "profileUrl" => "https://www.notion.so",
      "workspaceId" => body["workspace_id"],
      "owner" => body["owner"]
    }
  end

  defp basic_auth do
    Base.encode64("#{Env.notion_client_id()}:#{Env.notion_client_secret()}")
  end

  defp oauth_error(payload, fallback) when is_map(payload) do
    payload["error_description"] || payload["error"] || fallback
  end

  defp oauth_error(_, fallback), do: fallback
end
