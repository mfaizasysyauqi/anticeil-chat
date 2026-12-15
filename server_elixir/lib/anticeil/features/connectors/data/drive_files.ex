defmodule Anticeil.Features.Connectors.Data.DriveFiles do
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.Clients.GoogleWorkspaceClient

  @default_base_url "https://www.googleapis.com/drive/v3"
  @default_max_results 10
  @query_fields "files(id,name,mimeType,modifiedTime,size,webViewLink)"
  @max_content_chars 8000

  def list_files(user_id, params \\ %{}) do
    query = trimmed(params["query"])

    q =
      if query == nil,
        do: "trashed = false",
        else: "trashed = false and name contains '#{escape_query(query)}'"

    fetch_files(user_id, q, params)
  end

  def search_files(user_id, params \\ %{}) do
    query = trimmed(params["query"])

    if query == nil do
      {:error, "query wajib diisi."}
    else
      escaped = escape_query(query)
      q = "trashed = false and (name contains '#{escaped}' or fullText contains '#{escaped}')"
      fetch_files(user_id, q, params)
    end
  end

  def get_file(user_id, file_id) do
    file_id = normalize_id(file_id)

    if file_id == nil do
      {:error, "fileId wajib diisi."}
    else
      with {:ok, token} <- access_token(user_id),
           {:ok, file} <-
             get(token, "/files/#{URI.encode_www_form(file_id)}", %{
               "fields" => "id,name,mimeType,modifiedTime,size,webViewLink,description"
             }) do
        {:ok, normalize_file(file)}
      end
    end
  end

  def read_file(user_id, file_id) do
    file_id = normalize_id(file_id)

    if file_id == nil do
      {:error, "fileId wajib diisi."}
    else
      with {:ok, token} <- access_token(user_id),
           {:ok, meta} <-
             get(token, "/files/#{URI.encode_www_form(file_id)}", %{
               "fields" => "id,name,mimeType,size"
             }),
           {:ok, content} <- read_content(token, meta) do
        {:ok,
         %{
           "id" => meta["id"],
           "name" => meta["name"],
           "mimeType" => meta["mimeType"],
           "content" => String.slice(content, 0, @max_content_chars)
         }}
      end
    end
  end

  defp fetch_files(user_id, q, params) do
    with {:ok, token} <- access_token(user_id),
         {:ok, body} <-
           get(token, "/files", %{
             "q" => q,
             "pageSize" => max_results(params),
             "orderBy" => "modifiedTime desc",
             "fields" => @query_fields
           }) do
      {:ok, body |> Map.get("files", []) |> List.wrap() |> Enum.map(&normalize_file/1)}
    end
  end

  defp read_content(token, meta) do
    mime = to_string(meta["mimeType"])
    file_path = "/files/#{URI.encode_www_form(meta["id"])}"

    cond do
      mime == "application/vnd.google-apps.document" ->
        get_text(token, file_path <> "/export", %{"mimeType" => "text/plain"})

      mime == "application/vnd.google-apps.spreadsheet" ->
        get_text(token, file_path <> "/export", %{"mimeType" => "text/csv"})

      String.starts_with?(mime, "text/") or mime in ["application/json", "application/xml"] ->
        get_text(token, file_path, %{"alt" => "media"})

      true ->
        {:error, "Tipe file #{mime} belum didukung untuk dibaca."}
    end
  end

  defp normalize_file(file) do
    %{
      "id" => file["id"],
      "name" => file["name"],
      "mimeType" => file["mimeType"],
      "modifiedTime" => file["modifiedTime"],
      "size" => file["size"],
      "url" => file["webViewLink"],
      "description" => file["description"]
    }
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

  defp get(token, path, query) do
    case Req.get(base_url() <> path, request_options(token, query)) do
      {:ok, %{status: status, body: body}} when status in 200..299 and is_map(body) ->
        {:ok, body}

      {:ok, %{status: status, body: body}} ->
        {:error, error_for(status, body)}

      {:error, error} ->
        {:error, Exception.message(error)}
    end
  end

  defp get_text(token, path, query) do
    case Req.get(base_url() <> path, request_options(token, query)) do
      {:ok, %{status: status, body: body}} when status in 200..299 ->
        {:ok, to_string(body)}

      {:ok, %{status: status, body: body}} ->
        {:error, error_for(status, body)}

      {:error, error} ->
        {:error, Exception.message(error)}
    end
  end

  defp request_options(token, query) do
    [
      headers: [{"authorization", "Bearer #{token}"}],
      params: query,
      retry: false,
      receive_timeout: 20_000
    ] ++ http_options()
  end

  defp error_for(status, body) do
    message =
      cond do
        is_map(body) -> get_in(body, ["error", "message"]) || ""
        is_binary(body) -> String.slice(body, 0, 200)
        true -> ""
      end

    cond do
      status == 401 ->
        :invalid_token

      status == 403 and String.contains?(String.downcase(message), "insufficient") ->
        :reconnect_required

      true ->
        "Drive error (#{status}): #{message}"
    end
  end

  defp max_results(params) do
    value = params["maxResults"]

    if is_number(value),
      do: value |> round() |> max(1) |> min(50),
      else: @default_max_results
  end

  defp escape_query(value), do: String.replace(to_string(value), "'", "\\'")

  defp normalize_id(value) do
    id = value |> to_string() |> String.trim()
    if id == "", do: nil, else: id
  end

  defp trimmed(value) do
    text = value |> to_string() |> String.trim()
    if text == "", do: nil, else: text
  end

  defp base_url do
    Application.get_env(:anticeil_chat_api, :drive_api_base, @default_base_url)
  end

  defp http_options do
    Application.get_env(:anticeil_chat_api, :drive_http_options, [])
  end
end
