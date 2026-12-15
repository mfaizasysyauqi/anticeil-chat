defmodule Anticeil.Features.Connectors.Presentation.Controllers.DocsController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Connectors.Data.DocsApi

  def action(conn, body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      action = to_string(body["action"] || "get_document")

      result =
        case action do
          "create_document" ->
            DocsApi.create_document(user_id, body["title"])

          "append_text" ->
            DocsApi.append_text(user_id, body["documentId"], body["text"])

          "replace_text" ->
            DocsApi.replace_text(user_id, body["documentId"], body["find"], body["replace"])

          _ ->
            DocsApi.get_document(user_id, body["documentId"])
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
      code: "DOCS_NOT_CONNECTED",
      message:
        "Hubungkan Google Drive/Docs terlebih dahulu di Pengaturan Pengguna -> Hubungkan Aplikasi."
    })
  end

  defp respond(conn, _action, {:error, reason})
       when reason in [:invalid_token, :reconnect_required] do
    conn
    |> put_status(401)
    |> json(%{
      success: false,
      code: "DOCS_RECONNECT_REQUIRED",
      message:
        "Token Google tidak valid atau scope Docs kurang. Hubungkan ulang akun Google Anda."
    })
  end

  defp respond(conn, _action, {:error, message}) do
    conn
    |> put_status(502)
    |> json(%{success: false, message: to_string(message)})
  end
end
