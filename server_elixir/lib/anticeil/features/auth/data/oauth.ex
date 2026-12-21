defmodule Anticeil.Features.Auth.Service.OAuth do
  def exchange_google_code(code, redirect_uri \\ nil) do
    token_response =
      Req.post!(
        "https://oauth2.googleapis.com/token",
        form: [
          client_id: Anticeil.Config.Env.google_client_id(),
          client_secret: Anticeil.Config.Env.google_client_secret(),
          code: code,
          grant_type: "authorization_code",
          redirect_uri: redirect_uri || Anticeil.Config.Env.google_redirect_uri()
        ]
      )

    token_data = token_response.body || %{}

    if token_response.status >= 400 or not is_map(token_data) or token_data["access_token"] == nil do
      raise oauth_error(token_data, "Google OAuth token exchange failed")
    end

    user_response =
      Req.get!("https://www.googleapis.com/oauth2/v3/userinfo",
        headers: [{"authorization", "Bearer #{token_data["access_token"]}"}]
      )

    profile = user_response.body || %{}

    if user_response.status >= 400 or not is_map(profile) or profile["email"] == nil do
      raise "Failed to fetch Google user info"
    end

    email = to_string(profile["email"])

    %{
      email: email,
      firstName:
        to_string(
          profile["given_name"] || profile["name"] || String.split(email, "@") |> List.first()
        ),
      lastName: to_string(profile["family_name"] || profile["given_name"] || "User"),
      imageUrl: if(profile["picture"], do: to_string(profile["picture"]), else: nil)
    }
  end

  def exchange_github_code(code) do
    client_id = Anticeil.Config.Env.github_client_id()
    client_secret = Anticeil.Config.Env.github_client_secret()

    if client_id == "" or client_secret == "" do
      raise "GitHub OAuth belum dikonfigurasi."
    end

    token_response =
      Req.post!(
        "https://github.com/login/oauth/access_token",
        json: %{
          client_id: client_id,
          client_secret: client_secret,
          code: code,
          redirect_uri: Anticeil.Config.Env.google_redirect_uri()
        },
        headers: [{"accept", "application/json"}]
      )

    token_data = token_response.body || %{}

    if not is_map(token_data) or token_data["access_token"] == nil do
      raise oauth_error(token_data, "GitHub OAuth token exchange failed")
    end

    headers = [
      {"accept", "application/vnd.github+json"},
      {"authorization", "Bearer #{token_data["access_token"]}"},
      {"user-agent", "anticeil-chat-api"}
    ]

    gh_user = Req.get!("https://api.github.com/user", headers: headers).body || %{}
    gh_emails = Req.get!("https://api.github.com/user/emails", headers: headers).body || []

    primary_email =
      gh_user["email"] ||
        case gh_emails do
          list when is_list(list) ->
            case Enum.find(list, & &1["primary"]) do
              nil -> List.first(list)
              email_entry -> email_entry
            end
            |> then(fn entry -> if is_map(entry), do: entry["email"], else: nil end)

          _ ->
            nil
        end

    if primary_email in [nil, ""] do
      raise "Tidak dapat membaca email akun GitHub"
    end

    parts =
      (gh_user["name"] || gh_user["login"] || "User")
      |> to_string()
      |> String.trim()
      |> String.split(~r/\s+/)

    %{
      email: to_string(primary_email),
      firstName: List.first(parts) || "User",
      lastName:
        parts
        |> Enum.drop(1)
        |> Enum.join(" ")
        |> then(&if(&1 == "", do: List.first(parts) || "User", else: &1)),
      imageUrl: if(gh_user["avatar_url"], do: to_string(gh_user["avatar_url"]), else: nil)
    }
  end

  def exchange_microsoft_code(code, redirect_uri \\ nil) do
    client_id = Anticeil.Config.Env.microsoft_client_id()
    client_secret = Anticeil.Config.Env.microsoft_client_secret()

    if client_id == "" or client_secret == "" do
      raise "Microsoft OAuth belum dikonfigurasi."
    end

    token_response =
      Req.post!(
        "https://login.microsoftonline.com/common/oauth2/v2.0/token",
        form: [
          client_id: client_id,
          client_secret: client_secret,
          code: code,
          grant_type: "authorization_code",
          redirect_uri: redirect_uri || Anticeil.Config.Env.google_redirect_uri()
        ]
      )

    token_data = token_response.body || %{}

    if token_response.status >= 400 or not is_map(token_data) or token_data["access_token"] == nil do
      raise oauth_error(token_data, "Microsoft OAuth token exchange failed")
    end

    me =
      Req.get!(
        "https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName,givenName,surname,displayName",
        headers: [{"authorization", "Bearer #{token_data["access_token"]}"}]
      ).body || %{}

    email = me["mail"] || me["userPrincipalName"]

    if email in [nil, ""] do
      raise "Tidak dapat membaca email akun Microsoft"
    end

    first_name = me["givenName"] || me["displayName"] || "User"

    %{
      email: to_string(email),
      firstName: to_string(first_name),
      lastName: to_string(me["surname"] || first_name),
      imageUrl: nil
    }
  end

  def exchange_okta_code(code, redirect_uri \\ nil) do
    domain = Anticeil.Config.Env.okta_domain()
    client_id = Anticeil.Config.Env.okta_client_id()
    client_secret = Anticeil.Config.Env.okta_client_secret()

    if domain == "" or client_id == "" do
      raise "Okta OAuth belum dikonfigurasi."
    end

    token_response =
      Req.post!(
        "https://#{domain}/oauth/token",
        form: [
          client_id: client_id,
          client_secret: client_secret,
          code: code,
          grant_type: "authorization_code",
          redirect_uri: redirect_uri || Anticeil.Config.Env.google_redirect_uri()
        ]
      )

    token_data = token_response.body || %{}

    if token_response.status >= 400 or not is_map(token_data) or token_data["access_token"] == nil do
      raise oauth_error(token_data, "Okta OAuth token exchange failed")
    end

    profile =
      Req.get!("https://#{domain}/userinfo",
        headers: [{"authorization", "Bearer #{token_data["access_token"]}"}]
      ).body || %{}

    email = profile["email"]

    if email in [nil, ""] do
      raise "Tidak dapat membaca email akun Okta"
    end

    %{
      email: to_string(email),
      firstName: to_string(profile["given_name"] || profile["name"] || "User"),
      lastName: to_string(profile["family_name"] || profile["given_name"] || "User"),
      imageUrl: if(profile["picture"], do: to_string(profile["picture"]), else: nil)
    }
  end

  defp oauth_error(token_data, fallback) when is_map(token_data) do
    token_data["error_description"] || token_data["error"] || fallback
  end

  defp oauth_error(_, fallback), do: fallback
end
