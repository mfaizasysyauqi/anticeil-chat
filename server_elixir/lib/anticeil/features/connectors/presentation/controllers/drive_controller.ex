defmodule Anticeil.Features.Connectors.Presentation.Controllers.DriveController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Connectors.Data.DriveFiles

  def action(conn, body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      action = to_string(body["action"] || "list_files")

      result =
        case action do
          "search_files" -> DriveFiles.search_files(user_id, body)
          "get_file" -> DriveFiles.get_file(user_id, body["fileId"])
          "read_file" -> DriveFiles.read_file(user_id, body["fileId"])
          _ -> DriveFiles.list_files(user_id, body)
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
      code: "DRIVE_NOT_CONNECTED",
      message:
        "Hubungkan Google Drive terlebih dahulu di Pengaturan Pengguna -> Hubungkan Aplikasi."
    })
  end

  defp respond(conn, _action, {:error, reason})
       when reason in [:invalid_token, :reconnect_required] do
    conn
    |> put_status(401)
    |> json(%{
      success: false,
      code: "DRIVE_RECONNECT_REQUIRED",
      message:
        "Token Google Drive tidak valid atau scope kurang. Hubungkan ulang akun Drive Anda."
    })
  end

  defp respond(conn, _action, {:error, message}) do
    conn
    |> put_status(502)
    |> json(%{success: false, message: to_string(message)})
  end
end
