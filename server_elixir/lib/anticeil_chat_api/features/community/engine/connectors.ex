defmodule AnticeilChatApi.Features.Community.Engine.Connectors do
  alias AnticeilChatApi.Core.Kv

  def load_user_connectors(user_id) do
    key = "community_connectors_#{user_id}"

    list =
      case Kv.get(key, nil) do
        list when is_list(list) ->
          list

        _ ->
          case Kv.get("community_connections_#{user_id}", []) do
            list when is_list(list) -> list
            _ -> []
          end
      end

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
          "connectedAt" => oauth_connector["connectedAt"] || AnticeilChatApi.Core.Time.now_iso()
        }

        updated = [synced | Enum.reject(list, &(is_map(&1) and &1["platformId"] == "github"))]
        Kv.set(key, updated)
        updated
      end
    else
      list
    end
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

      if is_map(target) and target["platformId"] == "github" do
        Kv.set("github_connector_#{user_id}", nil)
      end

      Kv.set(key, Enum.reject(list, &(is_map(&1) and &1["id"] == connector_id)))
      {:ok, %{success: true}}
    end
  end
end
