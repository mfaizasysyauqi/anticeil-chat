defmodule Anticeil.Features.Connectors.Presentation.Controllers.GmailController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Connectors.Data.GmailApi

  def action(conn, body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      action = to_string(body["action"] || "list_messages")

      result =
        case action do
          "get_message" -> GmailApi.get_message(user_id, body["messageId"])
          "list_labels" -> GmailApi.list_labels(user_id)
          _ -> GmailApi.list_messages(user_id, body)
        end

      respond(conn, action, result)
    else
      {:error, conn} -> conn
    end
  end

  defp respond(conn, action, {:ok, data}) do
    json(conn, %{success: true, action: action, data: data})
  end

  defp respond(conn, _action, {:error, :not_connected}) do
    conn
    |> put_status(400)
    |> json(%{
      success: false,
      code: "GMAIL_NOT_CONNECTED",
      message: "Hubungkan Gmail terlebih dahulu di Pengaturan Pengguna -> Hubungkan Aplikasi."
    })
  end

  defp respond(conn, _action, {:error, reason})
       when reason in [:invalid_token, :reconnect_required] do
    conn
    |> put_status(401)
    |> json(%{
      success: false,
      code: "GMAIL_RECONNECT_REQUIRED",
      message: "Token Gmail tidak valid atau scope kurang. Hubungkan ulang akun Gmail Anda."
    })
  end

  defp respond(conn, _action, {:error, message}) do
    conn
    |> put_status(502)
    |> json(%{success: false, message: to_string(message)})
  end
end
