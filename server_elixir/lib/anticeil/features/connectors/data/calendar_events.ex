defmodule Anticeil.Features.Connectors.Data.CalendarEvents do
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.Clients.GoogleWorkspaceClient

  @default_base_url "https://www.googleapis.com/calendar/v3"
  @max_results 20

  def list_events(user_id, params \\ %{}) do
    with {:ok, access_token} <- access_token(user_id) do
      {time_min, time_max} = time_bounds(params)

      query =
        %{
          "singleEvents" => "true",
          "orderBy" => "startTime",
          "maxResults" => max_results(params),
          "timeMin" => time_min,
          "timeMax" => time_max
        }
        |> maybe_put("q", trimmed(params["q"] || params["query"]))

      calendar_id = trimmed(params["calendarId"]) || "primary"

      with {:ok, body} <-
             get_request(
               access_token,
               "/calendars/#{URI.encode_www_form(calendar_id)}/events",
               query
             ) do
        events =
          body
          |> Map.get("items", [])
          |> List.wrap()
          |> Enum.map(&normalize_event/1)

        {:ok, events}
      end
    end
  end

  def get_event(user_id, event_id) do
    event_id = event_id |> to_string() |> String.trim()

    if event_id == "" do
      {:error, "eventId wajib diisi."}
    else
      with {:ok, access_token} <- access_token(user_id),
           {:ok, body} <-
             get_request(
               access_token,
               "/calendars/primary/events/#{URI.encode_www_form(event_id)}",
               %{}
             ) do
        {:ok, normalize_event(body)}
      end
    end
  end

  def create_event(user_id, params) do
    summary = trimmed(params["summary"] || params["title"])
    start_raw = trimmed(params["start"] || params["startTime"] || params["timeMin"])

    end_raw =
      trimmed(params["end"] || params["endTime"] || params["timeMax"]) || default_end(start_raw)

    cond do
      summary == nil ->
        {:error, "summary/title event wajib diisi."}

      start_raw == nil or not valid_datetime?(start_raw) ->
        {:error, "start event wajib RFC3339, contoh 2026-12-15T10:00:00+07:00."}

      end_raw == nil or not valid_datetime?(end_raw) ->
        {:error, "end event tidak valid."}

      true ->
        with {:ok, access_token} <- access_token(user_id) do
          body =
            %{
              "summary" => summary,
              "description" => to_string(params["description"] || ""),
              "location" => to_string(params["location"] || ""),
              "start" => %{"dateTime" => start_raw, "timeZone" => "Asia/Jakarta"},
              "end" => %{"dateTime" => end_raw, "timeZone" => "Asia/Jakarta"}
            }
            |> maybe_put("attendees", attendees(params["attendees"]))
            |> maybe_put("conferenceData", conference_data(params["createMeet"]))

          calendar_id = trimmed(params["calendarId"]) || "primary"

          query =
            if params["createMeet"] == true, do: %{"conferenceDataVersion" => "1"}, else: %{}

          with {:ok, created} <-
                 post_request(
                   access_token,
                   "/calendars/#{URI.encode_www_form(calendar_id)}/events",
                   query,
                   body
                 ) do
            {:ok, normalize_event(created)}
          end
        end
    end
  end

  def normalize_event(event) when is_map(event) do
    start_at = if is_map(event["start"]), do: event["start"], else: %{}
    end_at = if is_map(event["end"]), do: event["end"], else: %{}

    %{
      "id" => event["id"],
      "summary" => event["summary"] || "(tanpa judul)",
      "start" => start_at["dateTime"] || start_at["date"],
      "end" => end_at["dateTime"] || end_at["date"],
      "location" => event["location"],
      "meetingLink" => event["hangoutLink"],
      "htmlLink" => event["htmlLink"],
      "attendees" => length(List.wrap(event["attendees"])),
      "description" => String.slice(to_string(event["description"] || ""), 0, 500)
    }
  end

  def normalize_event(_event), do: %{}

  defp access_token(user_id) do
    connector = Kv.get("calendar_connector_#{user_id}", nil)
    access_token = if is_map(connector), do: connector["accessToken"], else: nil

    cond do
      access_token in [nil, ""] ->
        {:error, :not_connected}

      refresh_needed?(connector) ->
        refresh_access_token(user_id, connector)

      true ->
        {:ok, access_token}
    end
  end

  defp refresh_needed?(connector) do
    expires_at = connector["expiresAt"]
    not is_number(expires_at) or expires_at <= System.system_time(:millisecond) + 60_000
  end

  defp refresh_access_token(user_id, connector) do
    refresh_token = connector["refreshToken"]

    if refresh_token in [nil, ""] do
      {:error, :reconnect_required}
    else
      try do
        token = GoogleWorkspaceClient.refresh_access_token(refresh_token)

        updated =
          connector
          |> Map.put("accessToken", token["accessToken"])
          |> Map.put("expiresAt", token["expiresAt"])
          |> Map.put("refreshToken", token["refreshToken"])

        Kv.set("calendar_connector_#{user_id}", updated)
        {:ok, updated["accessToken"]}
      rescue
        error -> {:error, Exception.message(error)}
      end
    end
  end

  defp get_request(access_token, path, query) do
    options =
      [
        headers: [{"authorization", "Bearer #{access_token}"}],
        params: query,
        retry: false,
        receive_timeout: 10_000
      ] ++ http_options()

    case Req.get(base_url() <> path, options) do
      {:ok, %{status: status, body: body}} when status in 200..299 and is_map(body) ->
        {:ok, body}

      {:ok, %{status: status, body: body}} ->
        if scope_error?(status, body),
          do: {:error, :reconnect_required},
          else: {:error, api_error(status, body)}

      {:error, error} ->
        {:error, Exception.message(error)}
    end
  end

  defp post_request(access_token, path, query, body) do
    options =
      [
        headers: [{"authorization", "Bearer #{access_token}"}],
        params: query,
        json: body,
        retry: false,
        receive_timeout: 10_000
      ] ++ http_options()

    case Req.post(base_url() <> path, options) do
      {:ok, %{status: status, body: response}} when status in 200..299 and is_map(response) ->
        {:ok, response}

      {:ok, %{status: status, body: response}} ->
        if scope_error?(status, response),
          do: {:error, :reconnect_required},
          else: {:error, api_error(status, response)}

      {:error, error} ->
        {:error, Exception.message(error)}
    end
  end

  defp scope_error?(status, body) do
    message = if is_map(body), do: get_in(body, ["error", "message"]) || "", else: ""
    status == 403 and String.contains?(String.downcase(to_string(message)), "insufficient")
  end

  defp api_error(status, body) do
    message = if is_map(body), do: get_in(body, ["error", "message"]), else: nil
    "Google Calendar error (#{status}): #{message || "tidak diketahui"}"
  end

  defp default_end(start_raw) when is_binary(start_raw) do
    case DateTime.from_iso8601(start_raw) do
      {:ok, datetime, _offset} -> DateTime.add(datetime, 3_600, :second) |> DateTime.to_iso8601()
      _ -> nil
    end
  end

  defp default_end(_start_raw), do: nil

  defp valid_datetime?(value) do
    match?({:ok, _datetime, _offset}, DateTime.from_iso8601(value))
  end

  defp attendees(raw) when is_list(raw) do
    emails =
      raw
      |> Enum.map(&to_string/1)
      |> Enum.map(&String.trim/1)
      |> Enum.reject(&(&1 == ""))

    if emails == [], do: nil, else: Enum.map(emails, &%{"email" => &1})
  end

  defp attendees(raw) when is_binary(raw) do
    raw |> String.split([",", " "], trim: true) |> attendees()
  end

  defp attendees(_raw), do: nil

  defp conference_data(true) do
    %{
      "createRequest" => %{
        "requestId" => "anticeil-#{System.system_time(:microsecond)}",
        "conferenceSolutionKey" => %{"type" => "hangoutsMeet"}
      }
    }
  end

  defp conference_data(_value), do: nil

  defp time_bounds(params) do
    explicit_min = trimmed(params["timeMin"])
    explicit_max = trimmed(params["timeMax"])

    start = wib_day_start()

    days =
      case trimmed(params["range"]) do
        "today" -> 1
        "month" -> 30
        _ -> 7
      end

    {explicit_min || wib_iso(start), explicit_max || wib_iso(DateTime.add(start, days, :day))}
  end

  defp wib_day_start do
    now = DateTime.add(DateTime.utc_now(), 7 * 3_600, :second)
    %{now | hour: 0, minute: 0, second: 0, microsecond: {0, 0}}
  end

  defp wib_iso(datetime), do: Calendar.strftime(datetime, "%Y-%m-%dT%H:%M:%S") <> "+07:00"

  defp max_results(params) do
    value = params["maxResults"]

    if is_number(value),
      do: value |> round() |> max(1) |> min(50),
      else: @max_results
  end

  defp maybe_put(map, _key, nil), do: map
  defp maybe_put(map, key, value), do: Map.put(map, key, value)

  defp trimmed(value) do
    value = value |> to_string() |> String.trim()
    if value == "", do: nil, else: value
  end

  defp base_url do
    Application.get_env(:anticeil_chat_api, :google_calendar_api_base, @default_base_url)
  end

  defp http_options do
    Application.get_env(:anticeil_chat_api, :google_http_options, [])
  end
end
