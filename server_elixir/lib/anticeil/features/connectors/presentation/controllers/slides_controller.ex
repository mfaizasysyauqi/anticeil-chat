defmodule Anticeil.Features.Connectors.Presentation.Controllers.SlidesController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Connectors.Data.SlidesApi

  def action(conn, body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      action = to_string(body["action"] || "get_presentation")

      result =
        case action do
          "create_presentation" ->
            SlidesApi.create_presentation(user_id, body["title"])

          "add_slide" ->
            SlidesApi.add_slide(
              user_id,
              body["presentationId"],
              body["title"],
              body["body"] || body["text"]
            )

          _ ->
            SlidesApi.get_presentation(user_id, body["presentationId"])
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
      code: "SLIDES_NOT_CONNECTED",
      message:
        "Hubungkan Google Drive/Slides terlebih dahulu di Pengaturan Pengguna -> Hubungkan Aplikasi."
    })
  end

  defp respond(conn, _action, {:error, reason})
       when reason in [:invalid_token, :reconnect_required] do
    conn
    |> put_status(401)
    |> json(%{
      success: false,
      code: "SLIDES_RECONNECT_REQUIRED",
      message:
        "Token Google tidak valid atau scope Slides kurang. Hubungkan ulang akun Google Anda."
    })
  end

  defp respond(conn, _action, {:error, message}) do
    conn
    |> put_status(502)
    |> json(%{success: false, message: to_string(message)})
  end
end
