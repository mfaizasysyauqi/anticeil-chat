defmodule Anticeil.Features.Connectors.Data.SheetsApi do
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.Clients.GoogleWorkspaceClient

  @default_base_url "https://sheets.googleapis.com/v4"

  def get_spreadsheet(user_id, spreadsheet_id) do
    with {:ok, id} <- required_id(spreadsheet_id),
         {:ok, token} <- access_token(user_id),
         {:ok, body} <-
           get(token, "/spreadsheets/#{URI.encode_www_form(id)}", %{
             "fields" => "spreadsheetId,properties.title,sheets.properties"
           }) do
      sheets =
        body
        |> Map.get("sheets", [])
        |> List.wrap()
        |> Enum.map(fn sheet ->
          props = get_in(sheet, ["properties"]) || %{}
          grid = props["gridProperties"] || %{}

          %{
            "title" => props["title"],
            "index" => props["index"],
            "rows" => grid["rowCount"],
            "columns" => grid["columnCount"]
          }
        end)

      {:ok,
       %{
         "spreadsheetId" => body["spreadsheetId"],
         "title" => get_in(body, ["properties", "title"]),
         "sheets" => sheets
       }}
    end
  end

  def read_range(user_id, params) do
    with {:ok, id} <- required_id(params["spreadsheetId"]),
         {:ok, range} <- required_range(params["range"]),
         {:ok, token} <- access_token(user_id),
         {:ok, body} <-
           get(
             token,
             "/spreadsheets/#{URI.encode_www_form(id)}/values/#{URI.encode(range)}",
             %{"majorDimension" => "ROWS"}
           ) do
      {:ok, %{"range" => body["range"], "values" => body["values"] || []}}
    end
  end

  def write_range(user_id, params) do
    id = params["spreadsheetId"]
    range = params["range"]
    values = params["values"]

    with {:ok, id} <- required_id(id),
         {:ok, range} <- required_range(range),
         {:ok, values} <- required_values(values),
         {:ok, token} <- access_token(user_id),
         {:ok, body} <-
           put(
             token,
             "/spreadsheets/#{URI.encode_www_form(id)}/values/#{URI.encode(range)}",
             %{"valueInputOption" => "USER_ENTERED"},
             %{"values" => values}
           ) do
      {:ok,
       %{
         "updatedRange" => body["updatedRange"],
         "updatedRows" => body["updatedRows"],
         "updatedCells" => body["updatedCells"]
       }}
    end
  end

  def append_rows(user_id, params) do
    id = params["spreadsheetId"]
    range = params["range"]
    values = params["values"]

    with {:ok, id} <- required_id(id),
         {:ok, range} <- required_range(range),
         {:ok, values} <- required_values(values),
         {:ok, token} <- access_token(user_id),
         {:ok, body} <-
           post(
             token,
             "/spreadsheets/#{URI.encode_www_form(id)}/values/#{URI.encode(range)}:append",
             %{"valueInputOption" => "USER_ENTERED", "insertDataOption" => "INSERT_ROWS"},
             %{"values" => values}
           ) do
      {:ok,
       %{
         "updatedRange" => get_in(body, ["updates", "updatedRange"]),
         "updatedRows" => get_in(body, ["updates", "updatedRows"]),
         "updatedCells" => get_in(body, ["updates", "updatedCells"])
       }}
    end
  end

  def create_spreadsheet(user_id, params) do
    title = trimmed(params["title"]) || "Untitled"

    with {:ok, token} <- access_token(user_id),
         {:ok, body} <-
           post(token, "/spreadsheets", %{}, %{"properties" => %{"title" => title}}) do
      {:ok,
       %{
         "spreadsheetId" => body["spreadsheetId"],
         "title" => get_in(body, ["properties", "title"]),
         "url" => body["spreadsheetUrl"]
       }}
    end
  end

  defp required_id(value) do
    id = value |> to_string() |> String.trim()
    if id == "", do: {:error, "spreadsheetId wajib diisi."}, else: {:ok, id}
  end

  defp required_range(value) do
    range = value |> to_string() |> String.trim()
    if range == "", do: {:error, "range wajib diisi, contoh Sheet1!A1:D10."}, else: {:ok, range}
  end

  defp required_values(values) when is_list(values) and values != [], do: {:ok, values}
  defp required_values(_values), do: {:error, "values wajib diisi (array of array)."}

  defp access_token(user_id) do
    connector = Kv.get("drive_connector_#{user_id}", nil)
    token = if is_map(connector), do: connector["accessToken"], else: nil

    cond do
      token in [nil, ""] ->
        {:error, :not_connected}

      refresh_needed?(connector) ->
        refresh(user_id, connector)

      true ->
        {:ok, token}
    end
  end

  defp refresh_needed?(connector) do
    expires_at = connector["expiresAt"]
    not is_number(expires_at) or expires_at <= System.system_time(:millisecond) + 60_000
  end

  defp refresh(user_id, connector) do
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

        Kv.set("drive_connector_#{user_id}", updated)
        {:ok, updated["accessToken"]}
      rescue
        error -> {:error, Exception.message(error)}
      end
    end
  end

  defp get(token, path, query), do: request(:get, token, path, query, nil)
  defp put(token, path, query, body), do: request(:put, token, path, query, body)
  defp post(token, path, query, body), do: request(:post, token, path, query, body)

  defp request(method, token, path, query, body) do
    options =
      [
        headers: [{"authorization", "Bearer #{token}"}],
        params: query,
        retry: false,
        receive_timeout: 20_000
      ] ++ http_options()

    options = if body, do: Keyword.put(options, :json, body), else: options
    url = base_url() <> path

    result =
      case method do
        :get -> Req.get(url, options)
        :put -> Req.put(url, options)
        :post -> Req.post(url, options)
      end

    case result do
      {:ok, %{status: status, body: response}} when status in 200..299 and is_map(response) ->
        {:ok, response}

      {:ok, %{status: status, body: response}} ->
        {:error, error_for(status, response)}

      {:error, error} ->
        {:error, Exception.message(error)}
    end
  end

  defp error_for(status, body) do
    message = if is_map(body), do: get_in(body, ["error", "message"]) || "", else: ""

    cond do
      status == 401 ->
        :invalid_token

      status == 403 and String.contains?(String.downcase(message), "insufficient") ->
        :reconnect_required

      true ->
        "Sheets error (#{status}): #{message}"
    end
  end

  defp trimmed(value) do
    text = value |> to_string() |> String.trim()
    if text == "", do: nil, else: text
  end

  defp base_url do
    Application.get_env(:anticeil_chat_api, :sheets_api_base, @default_base_url)
  end

  defp http_options do
    Application.get_env(:anticeil_chat_api, :sheets_http_options, [])
  end
end
