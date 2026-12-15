defmodule Anticeil.Features.Connectors.Presentation.Controllers.NotionController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Connectors.Data.NotionPages

  def action(conn, body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      action = to_string(body["action"] || "search")

      result =
        case action do
          "get_page" ->
            NotionPages.get_page(user_id, body["pageId"])

          "create_page" ->
            NotionPages.create_page(user_id, body)

          "append_content" ->
            NotionPages.append_content(user_id, body)

          "update_title" ->
            NotionPages.update_title(user_id, body)

          "list_comments" ->
            NotionPages.list_comments(user_id, body["pageId"])

          _ ->
            NotionPages.search(user_id, body["query"])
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
      code: "NOTION_NOT_CONNECTED",
      message: "Hubungkan Notion terlebih dahulu di Pengaturan Pengguna -> Hubungkan Aplikasi."
    })
  end

  defp respond(conn, _action, {:error, :invalid_token}) do
    conn
    |> put_status(401)
    |> json(%{
      success: false,
      code: "NOTION_RECONNECT_REQUIRED",
      message: "Token Notion tidak valid atau kedaluwarsa. Hubungkan ulang akun Notion Anda."
    })
  end

  defp respond(conn, _action, {:error, message}) do
    conn
    |> put_status(502)
    |> json(%{success: false, message: to_string(message)})
  end
end
