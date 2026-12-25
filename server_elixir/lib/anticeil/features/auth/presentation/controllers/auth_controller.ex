defmodule Anticeil.Features.Auth.Presentation.Controllers.AuthController do
  use AnticeilWeb, :controller

  alias Anticeil.Config.Env
  alias Anticeil.Core.{AuthCookies, Hash, Ids, Kv}
  alias Anticeil.Features.Auth.Service
  alias Anticeil.Features.Auth.Service.{EmailFlow, OAuthFlow, PasswordPolicy, QrFlow}
  alias Anticeil.Features.Auth.Domain.UseCases.MintFlowSsoToken

  def federated_login(conn, params) do
    provider_name = params["providerName"] || "google"
    origin = get_req_header(conn, "origin") |> List.first()

    case OAuthFlow.build_login_url(
           provider_name,
           params["redirectUri"],
           origin,
           params["native"] in ["1", "true", true]
         ) do
      {:ok, login_url, state_nonce} ->
        conn |> put_oauth_state_cookie(state_nonce) |> json(%{loginUrl: login_url})

      {:error, :invalid_redirect} ->
        conn |> put_status(400) |> json(%{message: "Invalid redirectUri origin"})

      {:error, message} ->
        conn |> put_status(400) |> json(%{message: message})
    end
  end

  def federated_claim(conn, params) do
    origin = get_req_header(conn, "origin") |> List.first()

    case OAuthFlow.claim(%{
           "code" => params["code"],
           "state" => params["state"],
           "cookieNonce" => conn.cookies["anticeil_oauth_state"],
           "redirectUri" => params["redirectUri"],
           "origin" => origin
         }) do
      {:ok, session} ->
        conn
        |> delete_resp_cookie("anticeil_oauth_state")
        |> AuthCookies.put_session(session["token"])
        |> json(session)

      {:error, :unauthorized, message} ->
        conn |> put_status(401) |> json(%{message: message})

      {:error, :bad_request, message} ->
        conn |> put_status(400) |> json(%{message: message})
    end
  end

  def native_handoff(conn, params) do
    case OAuthFlow.redeem_native_handoff(params["code"]) do
      {:ok, session} ->
        conn
        |> AuthCookies.put_session(session["token"])
        |> json(session)

      {:error, _reason} ->
        conn
        |> put_status(401)
        |> json(%{message: "Kode login tidak valid atau sudah kedaluwarsa."})
    end
  end

  def sign_in(conn, params) do
    params =
      Anticeil.Features.Auth.Presentation.Validators.AuthRequestValidator.validate_credentials(
        params
      )

    Service.ensure_core_auth_tables()

    case EmailFlow.sign_in(params["email"], params["password"]) do
      {:ok, session} ->
        conn |> AuthCookies.put_session(session["token"]) |> json(session)

      {:error, :missing_credentials} ->
        conn |> put_status(400) |> json(%{message: "Email dan password wajib diisi"})

      {:error, :email_not_verified} ->
        conn
        |> put_status(403)
        |> json(%{
          code: "EMAIL_NOT_VERIFIED",
          message: "Email belum dikonfirmasi. Cek inbox Anda atau kirim ulang tautan verifikasi."
        })

      {:error, _reason} ->
        conn |> put_status(401) |> json(%{message: "Email atau password salah"})
    end
  end

  def sign_up(conn, params) do
    if System.get_env("AP_DISABLE_SIGNUP") in ["true", "1"] do
      conn |> put_status(403) |> json(%{message: "Registrasi dinonaktifkan pada lingkungan ini."})
    else
      do_sign_up(conn, params)
    end
  end

  defp do_sign_up(conn, params) do
    params =
      Anticeil.Features.Auth.Presentation.Validators.AuthRequestValidator.validate_credentials(
        params
      )

    Service.ensure_core_auth_tables()

    case EmailFlow.sign_up(%{
           "email" => params["email"],
           "password" => params["password"],
           "firstName" => params["firstName"] || "User",
           "lastName" => params["lastName"] || "Anticeil"
         }) do
      {:ok, session} ->
        conn |> AuthCookies.put_session(session["token"]) |> json(session)

      {:pending_verification, email} ->
        json(conn, %{success: true, requiresEmailVerification: true, email: email})

      {:error, status, message} ->
        conn |> put_status(status) |> json(%{message: message})
    end
  end

  def sign_out(conn, _params) do
    conn |> AuthCookies.clear() |> json(%{success: true})
  end

  def verify_email(conn, params) do
    token = token_param(params)

    cond do
      token == "" ->
        conn |> put_status(400) |> json(%{message: "Token verifikasi wajib diisi."})

      EmailFlow.verify_email(token) == :ok ->
        json(conn, %{success: true, message: "Email berhasil dikonfirmasi. Silakan masuk."})

      true ->
        conn
        |> put_status(400)
        |> json(%{message: "Tautan verifikasi tidak valid atau sudah kedaluwarsa."})
    end
  end

  def resend_verification(conn, params) do
    EmailFlow.resend_verification(EmailFlow.normalize_email(params["email"]))

    json(conn, %{
      success: true,
      message: "Jika email terdaftar dan belum dikonfirmasi, tautan verifikasi telah dikirim."
    })
  end

  def forgot_password(conn, params) do
    EmailFlow.request_password_reset(EmailFlow.normalize_email(params["email"]))

    json(conn, %{
      success: true,
      message: "Jika email terdaftar, tautan reset password telah dikirim."
    })
  end

  def reset_password(conn, params) do
    token = token_param(params)
    password = params["password"] |> to_string()

    cond do
      token == "" ->
        conn |> put_status(400) |> json(%{message: "Token reset wajib diisi."})

      true ->
        case EmailFlow.reset_password(token, password) do
          :ok ->
            json(conn, %{success: true, message: "Password berhasil diubah. Silakan masuk."})

          {:error, :weak_password} ->
            conn |> put_status(400) |> json(%{message: PasswordPolicy.error_message()})

          {:error, _reason} ->
            conn
            |> put_status(400)
            |> json(%{message: "Tautan reset password tidak valid atau sudah kedaluwarsa."})
        end
    end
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
        exp_ms = QrFlow.parse_expiry_ms(ticket["expiresAt"])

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
              exp_ms = QrFlow.parse_expiry_ms(ticket["expiresAt"])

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
                  {issued_token, issued_user} = QrFlow.issue_session(user_id, principal)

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

  defp token_param(params), do: params |> Map.get("token", "") |> to_string() |> String.trim()
end
