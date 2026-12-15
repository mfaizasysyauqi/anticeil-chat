defmodule Anticeil.Features.Community.Data.Engine.AppTokens do
  alias Anticeil.Core.{Kv, Time}
  alias Anticeil.Features.Connectors.Data.Engine.Connectors

  @labels %{
    "notion" => "Notion",
    "telegram" => "Telegram",
    "discord" => "Discord",
    "anticeil-flow" => "Anticeil Flow"
  }

  def providers, do: Map.keys(@labels)

  def supported?(provider), do: Map.has_key?(@labels, provider)

  def label(provider), do: Map.get(@labels, provider, provider)

  def token_key(provider, user_id), do: "app_token_#{provider}_#{user_id}"

  def connect(user_id, provider, body) do
    token =
      (body["token"] || body["apiKey"] || body["accessToken"] || "")
      |> to_string()
      |> String.trim()

    if token == "" do
      {:error, 400, %{error: "TOKEN_REQUIRED", message: "Token atau API key wajib diisi."}}
    else
      base_url = (body["baseUrl"] || body["baseURL"] || "") |> to_string() |> String.trim()

      account_name =
        (body["accountName"] || body["name"] || "")
        |> to_string()
        |> String.trim()
        |> then(fn name -> if name == "", do: label(provider), else: name end)

      Kv.set(token_key(provider, user_id), %{
        "provider" => provider,
        "token" => token,
        "baseUrl" => if(base_url == "", do: nil, else: base_url),
        "connectedAt" => Time.now_iso()
      })

      save_connector(user_id, provider, %{
        "accountName" => account_name,
        "profileUrl" => if(base_url == "", do: nil, else: base_url)
      })
    end
  end

  def disconnect(user_id, provider) do
    if supported?(provider), do: Kv.set(token_key(provider, user_id), nil)
    :ok
  end

  defp save_connector(user_id, provider, meta) do
    key = "community_connectors_#{user_id}"
    list = Connectors.load_user_connectors(user_id)

    entry = %{
      "id" => "conn_#{provider}_#{user_id}",
      "platformId" => provider,
      "platformName" => label(provider),
      "icon" => provider,
      "accountName" => meta["accountName"],
      "displayName" => meta["accountName"],
      "profileUrl" => meta["profileUrl"],
      "avatarUrl" => nil,
      "displayOnProfile" => true,
      "displayStatus" => true,
      "verified" => false,
      "tokenConnected" => true,
      "oauthConnected" => false,
      "connectedAt" => Time.now_iso()
    }

    updated = [entry | Enum.reject(list, &(is_map(&1) and &1["platformId"] == provider))]
    Kv.set(key, updated)
    {:ok, entry}
  end
end
