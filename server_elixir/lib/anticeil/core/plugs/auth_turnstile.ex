defmodule Anticeil.Core.Plugs.AuthTurnstile do
  @moduledoc "Verifikasi Cloudflare Turnstile pada endpoint auth sensitif bila dikonfigurasi."

  import Plug.Conn

  @protected_suffixes [
    "/sign-in",
    "/sign-up",
    "/forgot-password",
    "/reset-password",
    "/resend-verification"
  ]

  def init(opts), do: opts

  def call(conn, _opts) do
    if protected?(conn) and configured?() do
      if verify(token_from(conn)) do
        conn
      else
        conn
        |> put_resp_content_type("application/json")
        |> send_resp(
          403,
          Jason.encode!(%{
            code: "CAPTCHA_REQUIRED",
            message: "Verifikasi anti-bot gagal. Selesaikan verifikasi lalu coba lagi."
          })
        )
        |> halt()
      end
    else
      conn
    end
  end

  def configured? do
    enforce?() and
      (secret_key() != "" or
         is_function(Application.get_env(:anticeil_chat_api, :turnstile_verify), 1))
  end

  defp enforce? do
    Application.get_env(:anticeil_chat_api, :turnstile_enforce, true)
  end

  def verify(token) do
    case Application.get_env(:anticeil_chat_api, :turnstile_verify) do
      fun when is_function(fun, 1) -> fun.(token) == :ok
      _ -> verify_with_cloudflare(token)
    end
  end

  defp verify_with_cloudflare(token) when is_binary(token) and byte_size(token) > 10 do
    case Req.post("https://challenges.cloudflare.com/turnstile/v0/siteverify",
           form: [secret: secret_key(), response: token],
           retry: false,
           receive_timeout: 10_000
         ) do
      {:ok, %{body: %{"success" => true}}} -> true
      _ -> false
    end
  end

  defp verify_with_cloudflare(_token), do: false

  defp token_from(conn) do
    params = conn.body_params || %{}

    params["turnstileToken"] || params["captchaToken"] ||
      List.first(get_req_header(conn, "x-turnstile-token"))
  end

  defp protected?(conn) do
    conn.method == "POST" and
      (String.starts_with?(conn.request_path, "/v1/authn") or
         String.starts_with?(conn.request_path, "/api/v1/authn") or
         String.starts_with?(conn.request_path, "/v1/authentication") or
         String.starts_with?(conn.request_path, "/api/v1/authentication")) and
      Enum.any?(@protected_suffixes, &String.ends_with?(conn.request_path, &1))
  end

  defp secret_key do
    String.trim(System.get_env("TURNSTILE_SECRET_KEY") || "")
  end
end
