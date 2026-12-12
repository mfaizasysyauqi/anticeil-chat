defmodule AnticeilChatApi.Features.Community.Engine.ConnectorCreate do
  alias AnticeilChatApi.Core.{Kv, Time}
  alias AnticeilChatApi.Features.Community.CreatorIntegration
  alias AnticeilChatApi.Features.Community.Engine.Connectors

  def create_connector(user_id, body) do
    if user_id in [nil, "", "default-user"] do
      {:error, 401, %{message: "Silakan masuk terlebih dahulu."}}
    else
      platform_id =
        (body["platformId"] || body["provider"] || "")
        |> to_string()
        |> String.trim()
        |> String.downcase()

      if platform_id == "" do
        {:error, 400, %{message: "Platform wajib diisi."}}
      else
        case platform_id do
          "github" ->
            create_github(user_id, body)

          provider when provider in ["twitch", "youtube"] ->
            create_creator(user_id, provider, body)

          _ ->
            {:error, 400, %{message: "Platform konektor tidak didukung."}}
        end
      end
    end
  end

  defp create_github(user_id, body) do
    oauth = Kv.get("github_connector_#{user_id}", nil)

    if not is_map(oauth) or oauth["accessToken"] in [nil, ""] do
      {:error, 401,
       %{
         error: "GITHUB_OAUTH_REQUIRED",
         message: "Hubungkan GitHub melalui GitHub OAuth terlebih dahulu."
       }}
    else
      case Req.get("https://api.github.com/user",
             headers: [
               {"authorization", "Bearer #{oauth["accessToken"]}"},
               {"user-agent", "anticeil-chat-api"},
               {"accept", "application/vnd.github+json"}
             ],
             retry: false,
             receive_timeout: 10_000
           ) do
        {:ok, %{status: status, body: gh}} when status < 400 and is_map(gh) ->
          verified = %{
            "platformId" => "github",
            "platformName" => "GitHub",
            "icon" => "github",
            "accountName" => gh["login"],
            "displayName" => gh["name"] || gh["login"],
            "profileUrl" => gh["html_url"] || "https://github.com/#{gh["login"]}",
            "avatarUrl" => gh["avatar_url"] || nil,
            "bio" => gh["bio"] || nil,
            "publicRepos" => if(is_number(gh["public_repos"]), do: gh["public_repos"], else: nil),
            "oauthConnected" => true
          }

          save_connector(user_id, "github", verified, body)

        _ ->
          {:error, 401,
           %{
             error: "GITHUB_OAUTH_EXPIRED",
             message:
               "Sesi GitHub OAuth tidak valid atau kadaluarsa. Silakan hubungkan ulang via OAuth."
           }}
      end
    end
  end

  defp create_creator(user_id, provider, body) do
    raw_input =
      body["channelUrl"] || body["accountName"] || body["channelName"] || body["input"] || ""

    case CreatorIntegration.normalize_creator_channel(provider, raw_input) do
      {:error, message} ->
        {:error, 400, %{message: message}}

      {:ok, normalized} ->
        meta =
          CreatorIntegration.verify_creator_channel_public(provider, normalized, %{
            skipLookup: body["skipPublicLookup"] == true
          })

        verified = %{
          "platformId" => provider,
          "platformName" => if(provider == "twitch", do: "Twitch", else: "YouTube"),
          "icon" => provider,
          "accountName" => normalized.accountName,
          "displayName" => meta[:displayTitle] || normalized.accountName,
          "profileUrl" => normalized.channelUrl,
          "avatarUrl" => meta[:avatarUrl] || nil,
          "verifiedOnline" => meta.verifiedOnline,
          "oauthConnected" => false
        }

        save_connector(user_id, provider, verified, body)
    end
  end

  defp save_connector(user_id, provider, verified, body) do
    key = "community_connectors_#{user_id}"
    list = Connectors.load_user_connectors(user_id)

    new_conn =
      verified
      |> Map.put("id", "conn_#{provider}_#{user_id}")
      |> Map.put("displayOnProfile", body["displayOnProfile"] != false)
      |> Map.put("displayStatus", body["displayStatus"] != false)
      |> Map.put("verified", true)
      |> Map.put("connectedAt", Time.now_iso())

    updated = [new_conn | Enum.reject(list, &(is_map(&1) and &1["platformId"] == provider))]
    Kv.set(key, updated)
    {:ok, new_conn}
  end
end
