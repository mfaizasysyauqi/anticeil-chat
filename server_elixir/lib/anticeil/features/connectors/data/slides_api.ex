defmodule Anticeil.Features.Connectors.Data.SlidesApi do
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.Clients.GoogleWorkspaceClient

  @default_base_url "https://slides.googleapis.com/v1"

  def get_presentation(user_id, presentation_id) do
    with {:ok, id} <- required_id(presentation_id),
         {:ok, token} <- access_token(user_id),
         {:ok, body} <- get(token, "/presentations/#{URI.encode_www_form(id)}", %{}) do
      slides =
        body
        |> Map.get("slides", [])
        |> List.wrap()
        |> Enum.map(fn slide ->
          %{"slideId" => slide["objectId"], "text" => slide_text(slide)}
        end)

      {:ok,
       %{
         "presentationId" => body["presentationId"],
         "title" => body["title"],
         "slideCount" => length(slides),
         "slides" => slides
       }}
    end
  end

  def create_presentation(user_id, title) do
    title = trimmed(title) || "Untitled"

    with {:ok, token} <- access_token(user_id),
         {:ok, body} <- post(token, "/presentations", %{}, %{"title" => title}) do
      {:ok, %{"presentationId" => body["presentationId"], "title" => body["title"]}}
    end
  end

  def add_slide(user_id, presentation_id, title, body_text) do
    with {:ok, id} <- required_id(presentation_id),
         {:ok, token} <- access_token(user_id),
         {:ok, created} <-
           post(token, "/presentations/#{URI.encode_www_form(id)}:batchUpdate", %{}, %{
             "requests" => [
               %{
                 "createSlide" => %{
                   "slideLayoutReference" => %{"predefinedLayout" => "TITLE_AND_BODY"}
                 }
               }
             ]
           }),
         slide_id when slide_id not in [nil, ""] <-
           get_in(created, ["replies", Access.at(0), "createSlide", "objectId"]),
         {:ok, presentation} <- get(token, "/presentations/#{URI.encode_www_form(id)}", %{}) do
      requests = text_requests(slide_placeholders(presentation, slide_id), title, body_text)

      result =
        if requests == [] do
          {:ok, %{}}
        else
          post(token, "/presentations/#{URI.encode_www_form(id)}:batchUpdate", %{}, %{
            "requests" => requests
          })
        end

      case result do
        {:ok, _body} ->
          {:ok,
           %{
             "presentationId" => id,
             "slideId" => slide_id,
             "title" => to_string(title || ""),
             "body" => to_string(body_text || "")
           }}

        error ->
          error
      end
    else
      nil -> {:error, "Gagal membuat slide baru."}
      {:error, _} = error -> error
    end
  end

  defp slide_text(slide) do
    slide
    |> Map.get("pageElements", [])
    |> List.wrap()
    |> Enum.map(fn element ->
      element
      |> get_in(["shape", "text", "textElements"])
      |> List.wrap()
      |> Enum.map(fn item -> get_in(item, ["textRun", "content"]) || "" end)
      |> Enum.join("")
    end)
    |> Enum.join("\n")
    |> String.trim()
  end

  defp slide_placeholders(presentation, slide_id) do
    slide =
      presentation
      |> Map.get("slides", [])
      |> List.wrap()
      |> Enum.find(fn item -> is_map(item) and item["objectId"] == slide_id end)

    elements = if is_map(slide), do: Map.get(slide, "pageElements", []), else: []

    elements
    |> List.wrap()
    |> Enum.reduce(%{}, fn element, acc ->
      type = get_in(element, ["placeholder", "type"])
      object_id = element["objectId"]

      if object_id && type in ["TITLE", "BODY", "SUBTITLE"],
        do: Map.put(acc, type, object_id),
        else: acc
    end)
  end

  defp text_requests(placeholders, title, body_text) do
    [
      insert_text_request(placeholders["TITLE"], title),
      insert_text_request(placeholders["BODY"] || placeholders["SUBTITLE"], body_text)
    ]
    |> Enum.reject(&is_nil/1)
  end

  defp insert_text_request(shape_id, text) do
    text = text |> to_string() |> String.trim()

    if shape_id in [nil, ""] or text == "" do
      nil
    else
      %{"insertText" => %{"objectId" => shape_id, "insertionIndex" => 0, "text" => text}}
    end
  end

  defp required_id(value) do
    id = value |> to_string() |> String.trim()
    if id == "", do: {:error, "presentationId wajib diisi."}, else: {:ok, id}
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
        "Slides error (#{status}): #{message}"
    end
  end

  defp trimmed(value) do
    text = value |> to_string() |> String.trim()
    if text == "", do: nil, else: text
  end

  defp base_url do
    Application.get_env(:anticeil_chat_api, :slides_api_base, @default_base_url)
  end

  defp http_options do
    Application.get_env(:anticeil_chat_api, :slides_http_options, [])
  end
end
