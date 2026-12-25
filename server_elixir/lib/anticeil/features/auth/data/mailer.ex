defmodule Anticeil.Features.Auth.Service.Mailer do
  @moduledoc "Email transaksional autentikasi (verifikasi email & reset password) via Resend."

  require Logger

  alias Anticeil.Config.Env

  def configured? do
    is_function(Application.get_env(:anticeil_chat_api, :auth_mailer), 3) or resend_key() != ""
  end

  def send_verification_email(email, token, first_name \\ nil) do
    link = "#{Env.frontend_url()}/antapps?verify_email=#{token}"
    subject = "Konfirmasi email akun Anticeil Anda"

    deliver(
      email,
      subject,
      layout_html(
        "Konfirmasi Email",
        first_name,
        "Terima kasih sudah mendaftar di Anticeil. Klik tombol di bawah untuk mengonfirmasi alamat email Anda.",
        "Konfirmasi Email",
        link,
        "Tautan ini berlaku 24 jam. Jika Anda tidak merasa mendaftar, abaikan email ini."
      )
    )
  end

  def send_password_reset_email(email, token, first_name \\ nil) do
    link = "#{Env.frontend_url()}/antapps?reset_password=#{token}"
    subject = "Reset password akun Anticeil"

    deliver(
      email,
      subject,
      layout_html(
        "Reset Password",
        first_name,
        "Kami menerima permintaan untuk mereset password akun Anticeil Anda. Klik tombol di bawah untuk membuat password baru.",
        "Buat Password Baru",
        link,
        "Tautan ini berlaku 1 jam. Jika Anda tidak merasa meminta reset, abaikan email ini dan password Anda tetap aman."
      )
    )
  end

  defp deliver(to, subject, html) do
    case Application.get_env(:anticeil_chat_api, :auth_mailer) do
      fun when is_function(fun, 3) ->
        fun.(to, subject, html)
        :ok

      _ ->
        deliver_via_resend(to, subject, html)
    end
  end

  defp deliver_via_resend(to, subject, html) do
    key = resend_key()

    if key == "" do
      :error
    else
      payload =
        %{
          from: from_email(),
          to: [to],
          subject: subject,
          html: html
        }
        |> put_reply_to()

      case Req.post("https://api.resend.com/emails",
             json: payload,
             headers: [{"authorization", "Bearer #{key}"}],
             retry: false
           ) do
        {:ok, %{status: status}} when status < 400 ->
          :ok

        {:ok, %{status: status, body: body}} ->
          Logger.warning("[Mailer] Resend rejected email (status=#{status}): #{inspect(body)}")
          :error

        {:error, reason} ->
          Logger.warning("[Mailer] Resend request failed: #{inspect(reason)}")
          :error
      end
    end
  end

  defp put_reply_to(payload) do
    case String.trim(System.get_env("RESEND_REPLY_TO") || "") do
      "" -> payload
      reply_to -> Map.put(payload, :reply_to, reply_to)
    end
  end

  defp layout_html(title, first_name, intro, cta, link, footer_note) do
    greeting = if first_name in [nil, ""], do: "Halo", else: "Halo #{html_escape(first_name)},"

    """
    <div style="font-family:Inter,Segoe UI,sans-serif;background:#f6f5fb;padding:32px 16px;">
      <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;border:1px solid #e9e5f5;">
        <div style="font-size:20px;font-weight:800;color:#6e41e2;letter-spacing:-0.02em;margin-bottom:24px;">Anticeil</div>
        <h1 style="font-size:20px;margin:0 0 12px;color:#18181b;">#{html_escape(title)}</h1>
        <p style="font-size:14px;line-height:1.6;color:#3f3f46;margin:0 0 8px;">#{greeting}</p>
        <p style="font-size:14px;line-height:1.6;color:#3f3f46;margin:0 0 24px;">#{intro}</p>
        <a href="#{link}" style="display:inline-block;background:#6e41e2;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:10px;">#{cta}</a>
        <p style="font-size:12px;line-height:1.6;color:#71717a;margin:24px 0 0;">#{footer_note}</p>
        <p style="font-size:12px;line-height:1.6;color:#a1a1aa;margin:12px 0 0;word-break:break-all;">#{link}</p>
      </div>
    </div>
    """
  end

  defp html_escape(value) do
    value
    |> to_string()
    |> String.replace("&", "&amp;")
    |> String.replace("<", "&lt;")
    |> String.replace(">", "&gt;")
    |> String.replace("\"", "&quot;")
  end

  defp resend_key, do: String.trim(System.get_env("RESEND_API_KEY") || "")

  defp from_email do
    (System.get_env("RESEND_FROM_EMAIL") || "Anticeil <no-reply@anticeil.com>")
    |> String.trim()
  end
end
