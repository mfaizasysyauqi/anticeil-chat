defmodule Anticeil.Features.Connectors.Data.DocsApi do
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.Clients.GoogleWorkspaceClient

  @default_base_url "https://docs.googleapis.com/v1"

  def get_document(user_id, document_id) do
    with {:ok, id} <- required_id(document_id, "documentId"),
         {:ok, token} <- access_token(user_id),
         {:ok, body} <- get(token, "/documents/#{URI.encode_www_form(id)}", %{}) do
      {:ok,
       %{
         "documentId" => body["documentId"],
         "title" => body["title"],
         "revisionId" => body["revisionId"],
         "content" => document_text(body)
       }}
    end
  end

  def create_document(user_id, title) do
    title = trimmed(title) || "Untitled"

    with {:ok, token} <- access_token(user_id),
         {:ok, body} <- post(token, "/documents", %{}, %{"title" => title}) do
      {:ok, %{"documentId" => body["documentId"], "title" => body["title"]}}
    end
  end

  def append_text(user_id, document_id, text) do
    with {:ok, id} <- required_id(document_id, "documentId"),
         {:ok, text} <- required_text(text),
         {:ok, token} <- access_token(user_id),
         {:ok, body} <-
           post(token, "/documents/#{URI.encode_www_form(id)}:batchUpdate", %{}, %{
             "requests" => [
               %{
                 "insertText" => %{
                   "endOfSegmentLocation" => %{"segmentId" => ""},
                   "text" => text
                 }
               }
             ]
           }) do
      {:ok, %{"documentId" => body["documentId"], "appendedChars" => String.length(text)}}
    end
  end

  def replace_text(user_id, document_id, find, replace) do
    with {:ok, id} <- required_id(document_id, "documentId"),
         {:ok, find} <- required_text(find),
         {:ok, token} <- access_token(user_id),
         {:ok, body} <-
           post(token, "/documents/#{URI.encode_www_form(id)}:batchUpdate", %{}, %{
             "requests" => [
               %{
                 "replaceAllText" => %{
                   "containsText" => %{"text" => find, "matchCase" => false},
                   "replaceText" => to_string(replace || "")
                 }
               }
             ]
           }) do
      changed =
        body
        |> Map.get("replies", [])
        |> List.wrap()
        |> Enum.map(fn reply -> get_in(reply, ["replaceAllText", "occurrencesChanged"]) || 0 end)
        |> Enum.sum()

      {:ok, %{"documentId" => body["documentId"], "occurrencesChanged" => changed}}
    end
  end

  defp document_text(document) do
    document
    |> get_in(["body", "content"])
    |> List.wrap()
    |> Enum.map(fn element ->
      element
      |> get_in(["paragraph", "elements"])
      |> List.wrap()
      |> Enum.map(fn item -> get_in(item, ["textRun", "content"]) || "" end)
      |> Enum.join("")
    end)
    |> Enum.join("")
  end

  defp required_id(value, label) do
    id = value |> to_string() |> String.trim()
    if id == "", do: {:error, "#{label} wajib diisi."}, else: {:ok, id}
  end

  defp required_text(value) do
    text = value |> to_string() |> String.trim()
    if text == "", do: {:error, "text wajib diisi."}, else: {:ok, text}
  end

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

    result = if method == :get, do: Req.get(url, options), else: Req.post(url, options)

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
        "Docs error (#{status}): #{message}"
    end
  end

  defp trimmed(value) do
    text = value |> to_string() |> String.trim()
    if text == "", do: nil, else: text
  end

  defp base_url do
    Application.get_env(:anticeil_chat_api, :docs_api_base, @default_base_url)
  end

  defp http_options do
    Application.get_env(:anticeil_chat_api, :docs_http_options, [])
  end
end
