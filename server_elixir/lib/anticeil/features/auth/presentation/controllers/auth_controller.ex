defmodule Anticeil.Features.Auth.Presentation.Controllers.AuthController do
  use AnticeilWeb, :controller

  alias Anticeil.Config.Env
  alias Anticeil.Core.{AuthCookies, Db, Hash, Ids, Kv, Users}
  alias Anticeil.Features.Auth.Service
  alias Anticeil.Features.Auth.OAuthState
  alias Anticeil.Features.Auth.Domain.UseCases.MintFlowSsoToken

  def federated_login(conn, params) do
    provider_name = params["providerName"] || "google"
    redirect_uri = params["redirectUri"]

    case validate_oauth_redirect_uri(redirect_uri) do
      nil ->
        conn |> put_status(400) |> json(%{message: "Invalid redirectUri origin"})

      checked ->
        resolved_redirect =
          cond do
            checked != "" -> checked
            true -> request_origin_redirect(conn) || Env.google_redirect_uri()
          end

        {state, state_nonce} = OAuthState.sign(provider_name)

        if provider_name == "github" do
          client_id = Env.github_client_id()

          if client_id == "" do
            conn |> put_status(400) |> json(%{message: "GitHub OAuth not configured"})
          else
            login_url =
              "https://github.com/login/oauth/authorize?" <>
                URI.encode_query(%{
                  "client_id" => client_id,
                  "redirect_uri" => resolved_redirect,
                  "scope" => "read:user user:email",
                  "state" => state
                })

            conn |> put_oauth_state_cookie(state_nonce) |> json(%{loginUrl: login_url})
          end
        else
          client_id = Env.google_client_id()

          if client_id == "" do
            conn |> put_status(400) |> json(%{message: "Google OAuth not configured"})
          else
            login_url =
              "https://accounts.google.com/o/oauth2/v2/auth?" <>
                URI.encode_query(%{
                  "client_id" => client_id,
                  "redirect_uri" => resolved_redirect,
                  "scope" => "email profile",
                  "response_type" => "code",
                  "state" => state
                })

            conn |> put_oauth_state_cookie(state_nonce) |> json(%{loginUrl: login_url})
          end
        end
    end
  end

  def federated_claim(conn, params) do
    code = params["code"]
    redirect_uri = params["redirectUri"]

    cond do
      code in [nil, ""] ->
        conn |> put_status(400) |> json(%{message: "Authorization code is required"})

      true ->
        with {:ok, state_data} <- OAuthState.verify(params["state"]),
             true <-
               OAuthState.matches_cookie?(
                 conn.cookies["anticeil_oauth_state"],
                 state_data.nonce
               ),
             provider_name = state_data.provider,
             checked when is_binary(checked) <- validate_oauth_redirect_uri(redirect_uri) do
          try do
            profile =
              if provider_name == "github" do
                Service.exchange_github_code(code)
              else
                exchange_redirect =
                  if checked == "", do: request_origin_redirect(conn), else: checked

                Service.exchange_google_code(code, exchange_redirect)
              end

            session =
              Service.provision_and_issue_session(%{
                email: profile.email,
                firstName: profile.firstName,
                lastName: profile.lastName,
                imageUrl: profile.imageUrl,
                provider: if(provider_name == "github", do: "GITHUB", else: "GOOGLE")
              })

            conn
            |> delete_resp_cookie("anticeil_oauth_state")
            |> AuthCookies.put_session(session["token"])
            |> json(session)
          rescue
            error ->
              conn
              |> put_status(401)
              |> json(%{message: Exception.message(error)})
          end
        else
          :error ->
            conn |> put_status(400) |> json(%{message: "Invalid or expired OAuth state"})

          false ->
            conn
            |> put_status(400)
            |> json(%{message: "OAuth state does not match this browser session"})

          nil ->
            conn |> put_status(400) |> json(%{message: "Invalid redirectUri origin"})
        end
    end
  end

  def sign_in(conn, params) do
    params =
      Anticeil.Features.Auth.Presentation.Validators.AuthRequestValidator.validate_credentials(
        params
      )

    Service.ensure_core_auth_tables()

    email = params["email"]
    password = params["password"]

    if email in [nil, ""] or password in [nil, ""] do
      conn |> put_status(400) |> json(%{message: "Email dan password wajib diisi"})
    else
      case Db.query(~s|SELECT * FROM "user_identity" WHERE LOWER(email) = LOWER($1) LIMIT 1|, [
             String.trim(email)
           ]) do
        {:ok, [identity | _]} ->
          password_hash = identity["password"]

          valid =
            is_binary(password_hash) and String.starts_with?(password_hash, "$2") and
              Bcrypt.verify_pass(password, password_hash)

          if valid do
            session =
              Service.provision_and_issue_session(%{
                email: identity["email"],
                firstName: identity["firstName"],
                lastName: identity["lastName"],
                imageUrl: identity["imageUrl"],
                provider: identity["provider"] || "EMAIL"
              })

            conn |> AuthCookies.put_session(session["token"]) |> json(session)
          else
            conn |> put_status(401) |> json(%{message: "Email atau password salah"})
          end

        _ ->
          conn |> put_status(401) |> json(%{message: "Email atau password salah"})
      end
    end
  end

  def sign_up(conn, params) do
    params =
      Anticeil.Features.Auth.Presentation.Validators.AuthRequestValidator.validate_credentials(
        params
      )

    Service.ensure_core_auth_tables()

    email = params["email"]
    password = params["password"]
    first_name = params["firstName"] || "User"
    last_name = params["lastName"] || "Anticeil"

    if email in [nil, ""] or not is_binary(password) or String.length(password) < 6 do
      conn
      |> put_status(400)
      |> json(%{message: "Email valid dan password minimal 6 karakter wajib diisi"})
    else
      case Db.query(~s|SELECT id FROM "user_identity" WHERE LOWER(email) = LOWER($1) LIMIT 1|, [
             String.trim(email)
           ]) do
        {:ok, [_ | _]} ->
          conn |> put_status(409) |> json(%{message: "Email sudah terdaftar"})

        _ ->
          password_hash = Bcrypt.hash_pwd_salt(password, log_rounds: 10)

          session =
            Service.provision_and_issue_session(%{
              email: email,
              firstName: first_name,
              lastName: last_name,
              provider: "EMAIL",
              passwordHash: password_hash
            })

          json(conn, session)
      end
    end
  end

  def sign_out(conn, _params) do
    conn |> AuthCookies.clear() |> json(%{success: true})
  end

  def session_exchange(conn, params) do
    token =
      params["token"] ||
        case get_req_header(conn, "authorization") do
          ["Bearer " <> raw] -> String.trim(raw)
          _ -> nil
        end

    origin = get_req_header(conn, "origin") |> List.first()

    cond do
      not trusted_origin?(origin) ->
        conn |> put_status(403) |> json(%{message: "Origin tidak diizinkan."})

      token in [nil, ""] ->
        conn |> put_status(400) |> json(%{message: "Token wajib diisi."})

      true ->
        case Anticeil.Core.Principal.verify_jwt_token(token) do
          nil ->
            conn |> put_status(401) |> json(%{message: "Token tidak valid."})

          decoded ->
            case Anticeil.Core.Principal.verify_principal_active(decoded) do
              nil ->
                conn |> put_status(401) |> json(%{message: "Token tidak valid."})

              _active ->
                conn |> AuthCookies.put_session(token) |> json(%{success: true})
            end
        end
    end
  end

  defp trusted_origin?(nil), do: false
  defp trusted_origin?(origin), do: Env.is_allowed_origin(origin)

  def qr_ticket(conn, _params) do
    ticket_id = "atc_qr_" <> Ids.generate_ap_id(18)
    poll_secret = :crypto.strong_rand_bytes(24) |> Base.encode16(case: :lower)
    poll_secret_hash = Hash.sha256_hex(poll_secret)
    expires_at = DateTime.utc_now() |> DateTime.add(120, :second) |> DateTime.to_iso8601()

    Kv.set("qr_auth_ticket_#{ticket_id}", %{
      "ticketId" => ticket_id,
      "pollSecretHash" => poll_secret_hash,
      "status" => "pending",
      "expiresAt" => expires_at,
      "createdAt" => DateTime.utc_now() |> DateTime.to_iso8601()
    })

    json(conn, %{
      ticketId: ticket_id,
      pollSecret: poll_secret,
      expiresAt: expires_at,
      ttlSeconds: 120
    })
  end

  def qr_ticket_status(conn, %{"ticketId" => ticket_id}) do
    key = "qr_auth_ticket_#{ticket_id}"

    case Kv.get(key, nil) do
      nil ->
        conn
        |> put_status(404)
        |> json(%{status: "not_found", message: "Tiket QR tidak ditemukan"})

      ticket ->
        exp_ms = parse_time_ms(ticket["expiresAt"])

        cond do
          exp_ms > 0 and System.system_time(:millisecond) > exp_ms ->
            Kv.set(key, nil)
            json(conn, %{status: "expired"})

          true ->
            incoming_secret =
              (conn.params["pollSecret"] || List.first(get_req_header(conn, "x-qr-poll-secret")) ||
                 "")
              |> to_string()
              |> String.trim()

            expected_hash = to_string(ticket["pollSecretHash"] || "")

            if expected_hash == "" or incoming_secret == "" or
                 not Hash.constant_time_equal(Hash.sha256_hex(incoming_secret), expected_hash) do
              conn
              |> put_status(403)
              |> json(%{status: "forbidden", message: "Secret polling tiket tidak valid"})
            else
              if ticket["status"] == "authorized" and ticket["token"] != nil and
                   ticket["user"] != nil do
                Kv.set(key, nil)
                json(conn, %{status: "authorized", token: ticket["token"], user: ticket["user"]})
              else
                json(conn, %{
                  status: ticket["status"] || "pending",
                  expiresAt: ticket["expiresAt"]
                })
              end
            end
        end
    end
  end

  def flow_sso(conn, _params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, _user_id, conn} ->
        case MintFlowSsoToken.execute(conn.assigns[:principal] || %{}) do
          {:ok, %{token: token, expiresIn: ttl}} ->
            json(conn, %{token: token, expiresIn: ttl})

          {:error, :platform_required} ->
            conn |> put_status(400) |> json(%{error: "PLATFORM_REQUIRED"})

          {:error, _reason} ->
            conn |> put_status(401) |> json(%{error: "AUTHENTICATION_REQUIRED"})
        end
    end
  end

  def qr_authorize(conn, params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        principal = conn.assigns[:principal]
        ticket_id = params["ticketId"]

        if ticket_id in [nil, ""] do
          conn |> put_status(400) |> json(%{message: "ticketId wajib diisi"})
        else
          key = "qr_auth_ticket_#{ticket_id}"

          case Kv.get(key, nil) do
            nil ->
              conn
              |> put_status(404)
              |> json(%{message: "Tiket QR tidak valid atau tidak ditemukan"})

            ticket ->
              exp_ms = parse_time_ms(ticket["expiresAt"])

              cond do
                ticket["status"] != "pending" ->
                  conn
                  |> put_status(409)
                  |> json(%{
                    message: "Tiket QR sudah digunakan atau tidak lagi menunggu otorisasi"
                  })

                exp_ms > 0 and System.system_time(:millisecond) > exp_ms ->
                  Kv.set(key, nil)

                  conn
                  |> put_status(410)
                  |> json(%{
                    message: "Kode QR sudah kedaluwarsa. Muat ulang kode QR di desktop."
                  })

                true ->
                  {issued_token, issued_user} = issue_qr_session(user_id, principal)

                  authorized_record =
                    ticket
                    |> Map.put("status", "authorized")
                    |> Map.put("authorizedBy", user_id)
                    |> Map.put("authorizedAt", DateTime.utc_now() |> DateTime.to_iso8601())
                    |> Map.put(
                      "expiresAt",
                      DateTime.utc_now() |> DateTime.add(30, :second) |> DateTime.to_iso8601()
                    )
                    |> Map.put("token", issued_token)
                    |> Map.put("user", issued_user)

                  Kv.set(key, authorized_record)

                  json(conn, %{success: true, ticketId: ticket_id})
              end
          end
        end
    end
  end

  defp issue_qr_session(user_id, principal) do
    profile = Users.get_db_user_profile(user_id)

    if profile && profile.email do
      session =
        Service.provision_and_issue_session(%{
          email: profile.email,
          firstName: profile.name || "User",
          lastName: "",
          imageUrl: nil,
          provider: "QR_AUTH"
        })

      {session["token"], session}
    else
      display_name =
        principal["name"] || principal["firstName"] ||
          String.split(to_string(principal["email"] || ""), "@") |> List.first() ||
          "Pengguna Anticeil"

      platform_id = get_in(principal, ["platform", "id"]) || principal["platformId"]
      project_id = Users.get_personal_project_id(platform_id)

      token =
        Anticeil.Core.Jwt.sign(%{
          "id" => user_id,
          "type" => principal["type"] || "USER",
          "email" => principal["email"] || "#{user_id}@anticeil.local",
          "name" => display_name,
          "platform" => principal["platform"],
          "projectId" => if(project_id, do: project_id, else: nil),
          "tokenVersion" => principal["tokenVersion"]
        })

      user = %{
        "id" => user_id,
        "email" => principal["email"] || "#{user_id}@anticeil.local",
        "firstName" => principal["firstName"] || display_name,
        "lastName" => principal["lastName"] || "",
        "name" => display_name,
        "imageUrl" => principal["imageUrl"] || nil,
        "token" => token
      }

      {token, user}
    end
  end

  defp require_auth_user_id(conn) do
    principal = conn.assigns[:principal]

    user_id =
      cond do
        is_map(principal) -> to_string(principal["id"] || principal["sub"] || "")
        true -> ""
      end

    if user_id == "" or user_id in ["me", "default-user"] do
      conn = conn |> put_status(401) |> json(%{ok: false, message: "Authentication required"})
      {:error, conn}
    else
      {:ok, user_id, conn}
    end
  end

  defp put_oauth_state_cookie(conn, nonce) do
    put_resp_cookie(conn, "anticeil_oauth_state", nonce,
      http_only: true,
      same_site: "Lax",
      max_age: 600,
      secure: conn.scheme == :https
    )
  end

  defp request_origin_redirect(conn) do
    case get_req_header(conn, "origin") do
      [origin | _] ->
        origin = String.trim(origin)

        if Env.is_allowed_origin(origin) do
          String.trim_trailing(origin, "/") <> "/redirect"
        end

      _ ->
        nil
    end
  end

  defp validate_oauth_redirect_uri(raw) do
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

  defp parse_time_ms(nil), do: 0

  defp parse_time_ms(value) when is_binary(value) do
    case DateTime.from_iso8601(value) do
      {:ok, dt, _} -> DateTime.to_unix(dt, :millisecond)
      _ -> 0
    end
  end

  defp parse_time_ms(%DateTime{} = value), do: DateTime.to_unix(value, :millisecond)
  defp parse_time_ms(_), do: 0
end
