defmodule Anticeil.Features.Connectors.Data.GmailApi do
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.Clients.GoogleWorkspaceClient

  @default_base_url "https://gmail.googleapis.com/gmail/v1"
  @default_max_results 5

  def list_messages(user_id, params \\ %{}) do
    with {:ok, token} <- access_token(user_id),
         {:ok, body} <- get(token, "/users/me/messages", query(params)) do
      messages =
        body
        |> Map.get("messages", [])
        |> List.wrap()
        |> Enum.take(max_results(params))
        |> Enum.map(fn message ->
          %{"id" => message["id"], "threadId" => message["threadId"]}
        end)

      {:ok, messages}
    end
  end

  def get_message(user_id, message_id) do
    message_id = message_id |> to_string() |> String.trim()

    if message_id == "" do
      {:error, "messageId wajib diisi."}
    else
      with {:ok, token} <- access_token(user_id),
           {:ok, message} <-
             get(token, "/users/me/messages/#{URI.encode_www_form(message_id)}", %{
               "format" => "full"
             }) do
        {:ok, normalize_message(message)}
      end
    end
  end

  def list_labels(user_id) do
    with {:ok, token} <- access_token(user_id),
         {:ok, body} <- get(token, "/users/me/labels", %{}) do
      labels =
        body
        |> Map.get("labels", [])
        |> List.wrap()
        |> Enum.map(fn label ->
          %{"id" => label["id"], "name" => label["name"], "type" => label["type"]}
        end)

      {:ok, labels}
    end
  end

  defp query(params) do
    %{
      "maxResults" => max_results(params)
    }
    |> maybe_put("q", trimmed(params["query"] || params["q"]))
  end

  defp normalize_message(message) do
    headers = if is_map(message), do: get_in(message, ["payload", "headers"]) || [], else: []

    header = fn name ->
      headers
      |> List.wrap()
      |> Enum.find(fn item ->
        is_map(item) and
          String.downcase(to_string(item["name"])) == String.downcase(name)
      end)
      |> then(fn item -> if is_map(item), do: item["value"], else: nil end)
    end

    %{
      "id" => message["id"],
      "threadId" => message["threadId"],
      "labelIds" => message["labelIds"],
      "snippet" => message["snippet"],
      "subject" => header.("Subject"),
      "from" => header.("From"),
      "to" => header.("To"),
      "date" => header.("Date"),
      "body" => body_text(message)
    }
  end

  defp body_text(message) do
    payload = if is_map(message), do: message["payload"] || %{}, else: %{}

    payload
    |> collect_parts([])
    |> Enum.find_value(fn part ->
      if part["mimeType"] == "text/plain",
        do: part |> get_in(["body", "data"]) |> decode_body()
    end) || message["snippet"] || ""
  end

  defp collect_parts(payload, acc) when is_map(payload) do
    acc = [payload | acc]

    Enum.reduce(List.wrap(payload["parts"]), acc, fn part, inner -> collect_parts(part, inner) end)
  end

  defp collect_parts(_payload, acc), do: acc

  defp decode_body(nil), do: nil

  defp decode_body(data) do
    case Base.url_decode64(to_string(data), padding: false) do
      {:ok, decoded} -> String.slice(decoded, 0, 8000)
      :error -> nil
    end
  end

  defp access_token(user_id) do
    connector = Kv.get("gmail_connector_#{user_id}", nil)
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

        Kv.set("gmail_connector_#{user_id}", updated)
        {:ok, updated["accessToken"]}
      rescue
        error -> {:error, Exception.message(error)}
      end
    end
  end

  defp get(token, path, query) do
    options =
      [
        headers: [{"authorization", "Bearer #{token}"}],
        params: query,
        retry: false,
        receive_timeout: 10_000
      ] ++ http_options()

    case Req.get(base_url() <> path, options) do
      {:ok, %{status: status, body: body}} when status in 200..299 and is_map(body) ->
        {:ok, body}

      {:ok, %{status: status, body: body}} ->
        {:error, error_for(status, body)}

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
        "Gmail error (#{status}): #{message}"
    end
  end

  defp max_results(params) do
    value = params["maxResults"]

    if is_number(value),
      do: value |> round() |> max(1) |> min(20),
      else: @default_max_results
  end

  defp maybe_put(map, _key, nil), do: map
  defp maybe_put(map, key, value), do: Map.put(map, key, value)

  defp trimmed(value) do
    text = value |> to_string() |> String.trim()
    if text == "", do: nil, else: text
  end

  defp base_url do
    Application.get_env(:anticeil_chat_api, :gmail_api_base, @default_base_url)
  end

  defp http_options do
    Application.get_env(:anticeil_chat_api, :gmail_http_options, [])
  end
end
