defmodule Anticeil.Features.Auth.Service.OAuthFlow do
  @moduledoc "Alur OAuth web: membangun URL login provider dan menukar authorization code."

  alias Anticeil.Config.Env
  alias Anticeil.Core.Db
  alias Anticeil.Features.Auth.{OAuthState, Service}

  def build_login_url(provider_name, redirect_uri, origin, native \\ false) do
    case validate_redirect_uri(redirect_uri) do
      nil ->
        {:error, :invalid_redirect}

      checked ->
        resolved_redirect =
          cond do
            checked != "" -> checked
            true -> origin_redirect(origin) || Env.google_redirect_uri()
          end

        {state, state_nonce} =
          OAuthState.sign(provider_name, native: native, redirect_uri: resolved_redirect)

        case provider_login_url(provider_name, resolved_redirect, state) do
          {:ok, login_url} -> {:ok, login_url, state_nonce}
          {:error, message} -> {:error, message}
        end
    end
  end

  def claim(params) do
    code = params["code"]

    cond do
      code in [nil, ""] ->
        {:error, :bad_request, "Authorization code is required"}

      true ->
        with {:ok, state_data} <- OAuthState.verify(params["state"]),
             true <-
               state_data.native or
                 OAuthState.matches_cookie?(params["cookieNonce"], state_data.nonce),
             provider_name = state_data.provider,
             redirect_uri = state_data.redirect_uri || params["redirectUri"],
             checked when is_binary(checked) <- validate_redirect_uri(redirect_uri) do
          try do
            profile = exchange_profile(provider_name, code, checked, params["origin"])

            Db.query(
              ~s|UPDATE "user_identity" SET verified = TRUE WHERE LOWER(email) = LOWER($1)|,
              [
                profile.email
              ]
            )

            session =
              Service.provision_and_issue_session(%{
                email: profile.email,
                firstName: profile.firstName,
                lastName: profile.lastName,
                imageUrl: profile.imageUrl,
                provider:
                  case provider_name do
                    "github" -> "GITHUB"
                    "microsoft" -> "MICROSOFT"
                    "okta" -> "OKTA"
                    _ -> "GOOGLE"
                  end
              })

            {:ok, maybe_attach_native_handoff(session, state_data)}
          rescue
            error -> {:error, :unauthorized, Exception.message(error)}
          end
        else
          :error -> {:error, :bad_request, "Invalid or expired OAuth state"}
          false -> {:error, :bad_request, "OAuth state does not match this browser session"}
          nil -> {:error, :bad_request, "Invalid redirectUri origin"}
        end
    end
  end

  def maybe_attach_native_handoff(session, %{native: true}) when is_map(session) do
    code = :crypto.strong_rand_bytes(24) |> Base.url_encode64(padding: false)

    Anticeil.Core.Kv.set("native_auth_handoff_#{code}", %{
      "session" => session,
      "expiresAt" => System.system_time(:millisecond) + 120_000
    })

    Map.put(session, "nativeHandoff", code)
  end

  def maybe_attach_native_handoff(session, _state_data), do: session

  def redeem_native_handoff(code) do
    key = "native_auth_handoff_#{to_string(code || "")}"
    data = Anticeil.Core.Kv.get(key, nil)
    Anticeil.Core.Kv.set(key, nil)

    case data do
      %{"session" => session, "expiresAt" => expires}
      when is_map(session) and is_number(expires) ->
        if System.system_time(:millisecond) <= expires do
          {:ok, session}
        else
          {:error, :expired}
        end

      _ ->
        {:error, :invalid}
    end
  end

  def validate_redirect_uri(raw) do
    clean = raw |> to_string() |> String.trim()

    if clean == "" do
      ""
    else
      uri = URI.parse(clean)

      origin =
        if uri.scheme != nil and uri.host != nil do
          "#{uri.scheme}://#{uri.host}#{if uri.port, do: ":#{uri.port}", else: ""}"
        else
          nil
        end

      if origin != nil and Env.is_allowed_origin(origin), do: clean, else: nil
    end
  end

  def origin_redirect(nil), do: nil

  def origin_redirect(origin) do
    origin = String.trim(origin)

    if Env.is_allowed_origin(origin) do
      String.trim_trailing(origin, "/") <> "/redirect"
    end
  end

  defp exchange_profile(provider_name, code, checked, origin) do
    case provider_name do
      "github" ->
        Service.exchange_github_code(code)

      "microsoft" ->
        Service.exchange_microsoft_code(code, resolve_redirect(checked, origin))

      "okta" ->
        Service.exchange_okta_code(code, resolve_redirect(checked, origin))

      _ ->
        exchange_redirect = if checked == "", do: origin_redirect(origin), else: checked
        Service.exchange_google_code(code, exchange_redirect)
    end
  end

  defp resolve_redirect(checked, origin) do
    if checked != "" do
      checked
    else
      origin_redirect(origin) || "#{Env.frontend_url()}/redirect"
    end
  end

  defp provider_login_url("microsoft", redirect, state) do
    client_id = Env.microsoft_client_id()

    if client_id == "" do
      {:error, "Microsoft OAuth not configured"}
    else
      login_url =
        "https://login.microsoftonline.com/common/oauth2/v2.0/authorize?" <>
          URI.encode_query(%{
            "client_id" => client_id,
            "redirect_uri" => redirect,
            "response_type" => "code",
            "response_mode" => "query",
            "scope" => "openid email profile User.Read",
            "state" => state
          })

      {:ok, login_url}
    end
  end

  defp provider_login_url("okta", redirect, state) do
    domain = Env.okta_domain()
    client_id = Env.okta_client_id()

    if domain == "" or client_id == "" do
      {:error, "Okta OAuth not configured"}
    else
      login_url =
        "https://#{domain}/authorize?" <>
          URI.encode_query(%{
            "client_id" => client_id,
            "redirect_uri" => redirect,
            "response_type" => "code",
            "scope" => "openid email profile",
            "state" => state
          })

      {:ok, login_url}
    end
  end

  defp provider_login_url("github", redirect, state) do
    client_id = Env.github_client_id()

    if client_id == "" do
      {:error, "GitHub OAuth not configured"}
    else
      login_url =
        "https://github.com/login/oauth/authorize?" <>
          URI.encode_query(%{
            "client_id" => client_id,
            "redirect_uri" => redirect,
            "scope" => "read:user user:email",
            "state" => state
          })

      {:ok, login_url}
    end
  end

  defp provider_login_url(_provider, redirect, state) do
    client_id = Env.google_client_id()

    if client_id == "" do
      {:error, "Google OAuth not configured"}
    else
      login_url =
        "https://accounts.google.com/o/oauth2/v2/auth?" <>
          URI.encode_query(%{
            "client_id" => client_id,
            "redirect_uri" => redirect,
            "scope" => "email profile",
            "response_type" => "code",
            "state" => state
          })

      {:ok, login_url}
    end
  end
end
