defmodule AnticeilWeb.CalendarEventsTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.CalendarEvents

  setup do
    Application.put_env(:anticeil_chat_api, :google_http_options, plug: {Req.Test, __MODULE__})

    on_exit(fn ->
      Application.delete_env(:anticeil_chat_api, :google_http_options)
    end)

    :ok
  end

  test "lists normalized events for the connected calendar" do
    user = sign_up("calendar-events@example.com")
    seed_calendar_connector(user["id"])

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.request_path == "/calendar/v3/calendars/primary/events"
      assert Plug.Conn.get_req_header(conn, "authorization") == ["Bearer calendar-token"]
      assert conn.query_string =~ "singleEvents=true"
      assert conn.query_string =~ "timeMin="

      Req.Test.json(conn, %{
        "items" => [
          %{
            "id" => "evt_1",
            "summary" => "Interview Backend",
            "start" => %{"dateTime" => "2026-12-15T10:00:00+07:00"},
            "end" => %{"dateTime" => "2026-12-15T11:00:00+07:00"},
            "hangoutLink" => "https://meet.google.com/abc-defg-hij",
            "attendees" => [%{"email" => "a@example.com"}, %{"email" => "b@example.com"}],
            "location" => "Google Meet"
          }
        ]
      })
    end)

    assert {:ok, [event]} = CalendarEvents.list_events(user["id"], %{"range" => "today"})
    assert event["summary"] == "Interview Backend"
    assert event["start"] == "2026-12-15T10:00:00+07:00"
    assert event["meetingLink"] == "https://meet.google.com/abc-defg-hij"
    assert event["attendees"] == 2
    assert event["location"] == "Google Meet"
  end

  test "returns not_connected when the calendar is not linked" do
    assert {:error, :not_connected} = CalendarEvents.list_events("user_without_calendar", %{})
  end

  test "the calendar events endpoint reports a missing connection" do
    user = sign_up("calendar-http@example.com")

    response =
      request(
        :post,
        "/v1/connectors/creator/calendar/events",
        %{"action" => "list_events"},
        user["token"]
      )

    assert response.status == 400
    assert json_body(response)["code"] == "CALENDAR_NOT_CONNECTED"
  end

  test "creates an event and returns it normalized" do
    user = sign_up("calendar-create@example.com")
    seed_calendar_connector(user["id"])

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "POST"
      assert conn.request_path == "/calendar/v3/calendars/primary/events"
      assert conn.query_string == "conferenceDataVersion=1"

      {:ok, raw, conn} = Plug.Conn.read_body(conn)
      body = Jason.decode!(raw)
      assert body["summary"] == "Interview Backend"
      assert body["start"]["dateTime"] == "2026-12-15T10:00:00+07:00"
      assert body["end"]["dateTime"] == "2026-12-15T11:00:00+07:00"
      assert [%{"email" => "panel@example.com"}] = body["attendees"]

      assert body["conferenceData"]["createRequest"]["conferenceSolutionKey"]["type"] ==
               "hangoutsMeet"

      Req.Test.json(conn, %{
        "id" => "evt_new",
        "summary" => "Interview Backend",
        "start" => %{"dateTime" => "2026-12-15T10:00:00+07:00"},
        "end" => %{"dateTime" => "2026-12-15T11:00:00+07:00"},
        "hangoutLink" => "https://meet.google.com/new"
      })
    end)

    assert {:ok, event} =
             CalendarEvents.create_event(user["id"], %{
               "summary" => "Interview Backend",
               "start" => "2026-12-15T10:00:00+07:00",
               "end" => "2026-12-15T11:00:00+07:00",
               "attendees" => ["panel@example.com"],
               "createMeet" => true
             })

    assert event["id"] == "evt_new"
    assert event["meetingLink"] == "https://meet.google.com/new"
  end

  test "rejects creating an event without a summary or a valid start" do
    assert {:error, message} =
             CalendarEvents.create_event("user_without_calendar", %{
               "start" => "2026-12-15T10:00:00+07:00"
             })

    assert message =~ "summary"

    seed_user = sign_up("calendar-create-invalid@example.com")
    seed_calendar_connector(seed_user["id"])

    assert {:error, message} =
             CalendarEvents.create_event(seed_user["id"], %{"summary" => "Tanpa waktu"})

    assert message =~ "start"
  end

  test "reports Google errors without leaking events" do
    user = sign_up("calendar-error@example.com")
    seed_calendar_connector(user["id"])

    Req.Test.stub(__MODULE__, fn conn ->
      conn
      |> Plug.Conn.put_status(500)
      |> Req.Test.json(%{"error" => %{"message" => "Backend Error"}})
    end)

    assert {:error, message} = CalendarEvents.list_events(user["id"], %{})
    assert message =~ "500"
    assert message =~ "Backend Error"
  end

  test "asks for a reconnect when Google reports insufficient scope" do
    user = sign_up("calendar-scope@example.com")
    seed_calendar_connector(user["id"])

    Req.Test.stub(__MODULE__, fn conn ->
      conn
      |> Plug.Conn.put_status(403)
      |> Req.Test.json(%{"error" => %{"message" => "Insufficient Permission"}})
    end)

    assert {:error, :reconnect_required} = CalendarEvents.list_events(user["id"], %{})
  end

  defp seed_calendar_connector(user_id) do
    Kv.set("calendar_connector_#{user_id}", %{
      "accessToken" => "calendar-token",
      "refreshToken" => "refresh-token",
      "expiresAt" => System.system_time(:millisecond) + 3_600_000,
      "accountName" => "user@example.com"
    })
  end
end
