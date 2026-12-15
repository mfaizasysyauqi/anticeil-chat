defmodule Anticeil.Features.Connectors.Presentation.Controllers.SheetsController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Connectors.Data.SheetsApi

  def action(conn, body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      action = to_string(body["action"] || "read_range")

      result =
        case action do
          "get_spreadsheet" -> SheetsApi.get_spreadsheet(user_id, body["spreadsheetId"])
          "write_range" -> SheetsApi.write_range(user_id, body)
          "append_rows" -> SheetsApi.append_rows(user_id, body)
          "create_spreadsheet" -> SheetsApi.create_spreadsheet(user_id, body)
          _ -> SheetsApi.read_range(user_id, body)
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
      code: "SHEETS_NOT_CONNECTED",
      message:
        "Hubungkan Google Drive/Sheets terlebih dahulu di Pengaturan Pengguna -> Hubungkan Aplikasi."
    })
  end

  defp respond(conn, _action, {:error, reason})
       when reason in [:invalid_token, :reconnect_required] do
    conn
    |> put_status(401)
    |> json(%{
      success: false,
      code: "SHEETS_RECONNECT_REQUIRED",
      message:
        "Token Google tidak valid atau scope Sheets kurang. Hubungkan ulang akun Google Anda."
    })
  end

  defp respond(conn, _action, {:error, message}) do
    conn
    |> put_status(502)
    |> json(%{success: false, message: to_string(message)})
  end
end
