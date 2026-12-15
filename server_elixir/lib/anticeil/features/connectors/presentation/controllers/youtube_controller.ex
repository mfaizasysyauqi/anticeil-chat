defmodule Anticeil.Features.Connectors.Presentation.Controllers.YouTubeController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Connectors.Data.YouTubeApi

  def action(conn, body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      action = to_string(body["action"] || "channel_info")

      result =
        case action do
          "list_videos" ->
            YouTubeApi.list_videos(user_id, body)

          "video_stats" ->
            YouTubeApi.video_stats(user_id, body["videoIds"])

          "search_videos" ->
            YouTubeApi.search_videos(user_id, body["query"], body)

          "list_comments" ->
            YouTubeApi.list_comments(user_id, body["videoId"], body)

          _ ->
            YouTubeApi.channel_info(user_id)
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
      code: "YOUTUBE_NOT_CONNECTED",
      message: "Hubungkan YouTube terlebih dahulu di Pengaturan Pengguna -> Hubungkan Aplikasi."
    })
  end

  defp respond(conn, _action, {:error, reason})
       when reason in [:invalid_token, :reconnect_required] do
    conn
    |> put_status(401)
    |> json(%{
      success: false,
      code: "YOUTUBE_RECONNECT_REQUIRED",
      message: "Token YouTube tidak valid atau scope kurang. Hubungkan ulang akun YouTube Anda."
    })
  end

  defp respond(conn, _action, {:error, message}) do
    conn
    |> put_status(502)
    |> json(%{success: false, message: to_string(message)})
  end
end
