defmodule Anticeil.Features.Community.Engine.Connectors do
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Community.Data.Engine.AppTokens

  def load_user_connectors(user_id) do
    user_id
    |> raw_user_connectors()
    |> merge_github_connector(user_id)
    |> merge_creator_connector(user_id, "twitch")
    |> merge_creator_connector(user_id, "youtube")
  end

  def get_connectors(user_id) do
    if user_id in [nil, "", "default-user"], do: [], else: load_user_connectors(user_id)
  end

  def update_connector(user_id, connector_id, body) do
    if user_id in [nil, "", "default-user"] do
      {:error, 401, %{message: "Silakan masuk terlebih dahulu."}}
    else
      key = "community_connectors_#{user_id}"
      list = load_user_connectors(user_id)

      updated =
        Enum.map(list, fn c ->
          if is_map(c) and c["id"] == connector_id, do: Map.merge(c, body), else: c
        end)

      Kv.set(key, updated)

      {:ok,
       %{
         success: true,
         connection: Enum.find(updated, &(is_map(&1) and &1["id"] == connector_id))
       }}
    end
  end

  def delete_connector(user_id, connector_id) do
    if user_id in [nil, "", "default-user"] do
      {:error, 401, %{message: "Silakan masuk terlebih dahulu."}}
    else
      key = "community_connectors_#{user_id}"
      list = load_user_connectors(user_id)
      target = Enum.find(list, &(is_map(&1) and &1["id"] == connector_id))

      if is_map(target) do
        case target["platformId"] do
          "github" ->
            Kv.set("github_connector_#{user_id}", nil)

          provider when provider in ["twitch", "youtube", "gmail", "drive", "calendar"] ->
            if target["oauthConnected"] == true,
              do: Kv.set("#{provider}_connector_#{user_id}", nil)

          provider ->
            AppTokens.disconnect(user_id, provider)
        end
      end

      Kv.set(key, Enum.reject(list, &(is_map(&1) and &1["id"] == connector_id)))
      {:ok, %{success: true}}
    end
  end

  defp raw_user_connectors(user_id) do
    key = "community_connectors_#{user_id}"

    case Kv.get(key, nil) do
      list when is_list(list) ->
        list

      _ ->
        case Kv.get("community_connections_#{user_id}", []) do
          list when is_list(list) -> list
          _ -> []
        end
    end
  end

  defp merge_github_connector(list, user_id) do
    oauth_connector = Kv.get("github_connector_#{user_id}", nil)

    if is_map(oauth_connector) and oauth_connector["accessToken"] not in [nil, ""] and
         oauth_connector["login"] not in [nil, ""] do
      has_oauth_github =
        Enum.any?(list, fn c ->
          is_map(c) and c["platformId"] == "github" and c["oauthConnected"] == true
        end)

      if has_oauth_github do
        list
      else
        login = oauth_connector["login"]

        synced = %{
          "id" => "conn_github_#{user_id}",
          "platformId" => "github",
          "platformName" => "GitHub",
          "icon" => "github",
          "accountName" => login,
          "displayName" => oauth_connector["name"] || login,
          "profileUrl" => oauth_connector["htmlUrl"] || "https://github.com/#{login}",
          "avatarUrl" => oauth_connector["avatarUrl"] || nil,
          "bio" => oauth_connector["bio"] || nil,
          "publicRepos" => oauth_connector["publicRepos"],
          "displayOnProfile" => true,
          "displayStatus" => true,
          "verified" => true,
          "oauthConnected" => true,
          "connectedAt" => oauth_connector["connectedAt"] || Anticeil.Core.Time.now_iso()
        }

        updated = [synced | Enum.reject(list, &(is_map(&1) and &1["platformId"] == "github"))]
        Kv.set("community_connectors_#{user_id}", updated)
        updated
      end
    else
      list
    end
  end

  defp merge_creator_connector(list, user_id, provider) do
    connector = Kv.get("#{provider}_connector_#{user_id}", nil)

    already_merged =
      Enum.any?(list, fn c ->
        is_map(c) and c["platformId"] == provider and c["oauthConnected"] == true
      end)

    if not is_map(connector) or connector["accessToken"] in [nil, ""] or
         connector["accountName"] in [nil, ""] or already_merged do
      list
    else
      entry = %{
        "id" => "conn_#{provider}_#{user_id}",
        "platformId" => provider,
        "platformName" => if(provider == "twitch", do: "Twitch", else: "YouTube"),
        "icon" => provider,
        "accountName" => connector["accountName"],
        "displayName" => connector["displayName"] || connector["accountName"],
        "profileUrl" => connector["profileUrl"],
        "avatarUrl" => connector["avatarUrl"] || nil,
        "displayOnProfile" => true,
        "displayStatus" => true,
        "verified" => true,
        "oauthConnected" => true,
        "connectedAt" => connector["connectedAt"] || Anticeil.Core.Time.now_iso()
      }

      updated = [entry | Enum.reject(list, &(is_map(&1) and &1["platformId"] == provider))]
      Kv.set("community_connectors_#{user_id}", updated)
      updated
    end
  end
end
