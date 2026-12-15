defmodule Anticeil.Features.Connectors.Presentation.Controllers.GoogleCalendarController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Connectors.Data.CalendarEvents

  def events(conn, body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      action = to_string(body["action"] || "list_events")

      result =
        case action do
          "get_event" ->
            CalendarEvents.get_event(user_id, body["eventId"])

          "create_event" ->
            CalendarEvents.create_event(user_id, body)

          "search_events" ->
            body
            |> Map.put("q", body["query"])
            |> then(&CalendarEvents.list_events(user_id, &1))

          _ ->
            CalendarEvents.list_events(user_id, body)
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
      code: "CALENDAR_NOT_CONNECTED",
      message:
        "Hubungkan Google Calendar terlebih dahulu di Pengaturan Pengguna -> Hubungkan Aplikasi."
    })
  end

  defp respond(conn, _action, {:error, :reconnect_required}) do
    conn
    |> put_status(401)
    |> json(%{
      success: false,
      code: "CALENDAR_RECONNECT_REQUIRED",
      message: "Sesi Google Calendar kedaluwarsa. Hubungkan ulang akun Calendar Anda."
    })
  end

  defp respond(conn, _action, {:error, message}) do
    conn
    |> put_status(502)
    |> json(%{success: false, message: to_string(message)})
  end
end
