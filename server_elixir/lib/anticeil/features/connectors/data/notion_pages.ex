defmodule Anticeil.Features.Connectors.Data.NotionPages do
  alias Anticeil.Core.Kv

  @default_base_url "https://api.notion.com/v1"
  @notion_version "2022-06-28"
  @max_blocks 80

  def search(user_id, query) do
    with {:ok, token} <- access_token(user_id),
         {:ok, body} <-
           post(token, "/search", %{"query" => to_string(query || ""), "page_size" => 10}) do
      results =
        body
        |> Map.get("results", [])
        |> List.wrap()
        |> Enum.map(&normalize_result/1)

      {:ok, results}
    end
  end

  def get_page(user_id, page_id) do
    page_id = normalize_id(page_id)

    if page_id == nil do
      {:error, "pageId wajib diisi."}
    else
      with {:ok, token} <- access_token(user_id),
           {:ok, page} <- get(token, "/pages/#{page_id}", %{}),
           {:ok, blocks} <- get(token, "/blocks/#{page_id}/children", %{"page_size" => 100}) do
        content =
          blocks
          |> Map.get("results", [])
          |> List.wrap()
          |> Enum.take(@max_blocks)
          |> Enum.map(&block_text/1)
          |> Enum.reject(&is_nil/1)
          |> Enum.join("\n")

        {:ok,
         %{
           "id" => page["id"],
           "title" => page_title(page),
           "url" => page["url"],
           "lastEdited" => page["last_edited_time"],
           "content" => content
         }}
      end
    end
  end

  def create_page(user_id, params) do
    parent_id = normalize_id(params["parentPageId"] || params["pageId"])
    title = trimmed(params["title"] || params["summary"])
    content = to_string(params["content"] || params["text"] || "")

    cond do
      parent_id == nil ->
        {:error, "parentPageId wajib diisi."}

      title == nil ->
        {:error, "title wajib diisi."}

      true ->
        with {:ok, token} <- access_token(user_id) do
          payload = %{
            "parent" => %{"page_id" => parent_id},
            "properties" => %{"title" => %{"title" => [rich_text(title)]}},
            "children" => content_blocks(content)
          }

          with {:ok, page} <- post(token, "/pages", payload) do
            {:ok, %{"id" => page["id"], "title" => page_title(page), "url" => page["url"]}}
          end
        end
    end
  end

  def append_content(user_id, params) do
    page_id = normalize_id(params["pageId"])
    content = to_string(params["content"] || params["text"] || "")

    cond do
      page_id == nil ->
        {:error, "pageId wajib diisi."}

      String.trim(content) == "" ->
        {:error, "content wajib diisi."}

      true ->
        with {:ok, token} <- access_token(user_id),
             {:ok, body} <-
               patch(token, "/blocks/#{page_id}/children", %{
                 "children" => content_blocks(content)
               }) do
          {:ok, %{"appended" => length(List.wrap(body["results"]))}}
        end
    end
  end

  def update_title(user_id, params) do
    page_id = normalize_id(params["pageId"])
    title = trimmed(params["title"])

    cond do
      page_id == nil ->
        {:error, "pageId wajib diisi."}

      title == nil ->
        {:error, "title wajib diisi."}

      true ->
        with {:ok, token} <- access_token(user_id),
             {:ok, page} <-
               patch(token, "/pages/#{page_id}", %{
                 "properties" => %{"title" => %{"title" => [rich_text(title)]}}
               }) do
          {:ok, %{"id" => page["id"], "title" => page_title(page)}}
        end
    end
  end

  def list_comments(user_id, page_id) do
    page_id = normalize_id(page_id)

    if page_id == nil do
      {:error, "pageId wajib diisi."}
    else
      with {:ok, token} <- access_token(user_id),
           {:ok, body} <- get(token, "/comments", %{"block_id" => page_id}) do
        comments =
          body
          |> Map.get("results", [])
          |> List.wrap()
          |> Enum.map(fn comment ->
            %{
              "id" => comment["id"],
              "text" => rich_text_plain(comment["rich_text"]),
              "createdTime" => comment["created_time"]
            }
          end)

        {:ok, comments}
      end
    end
  end

  defp access_token(user_id) do
    oauth = Kv.get("notion_connector_#{user_id}", nil)
    stored = Kv.get("app_token_notion_#{user_id}", nil)

    cond do
      is_map(oauth) and oauth["accessToken"] not in [nil, ""] -> {:ok, oauth["accessToken"]}
      is_map(stored) and stored["token"] not in [nil, ""] -> {:ok, stored["token"]}
      true -> {:error, :not_connected}
    end
  end

  defp get(token, path, query), do: request(:get, token, path, query, nil)
  defp post(token, path, body), do: request(:post, token, path, %{}, body)
  defp patch(token, path, body), do: request(:patch, token, path, %{}, body)

  defp request(method, token, path, query, body) do
    options =
      [
        headers: [
          {"authorization", "Bearer #{token}"},
          {"notion-version", @notion_version},
          {"content-type", "application/json"}
        ],
        params: query,
        retry: false,
        receive_timeout: 10_000
      ] ++ http_options()

    options = if body, do: Keyword.put(options, :json, body), else: options
    url = base_url() <> path

    result =
      case method do
        :get -> Req.get(url, options)
        :post -> Req.post(url, options)
        :patch -> Req.patch(url, options)
      end

    case result do
      {:ok, %{status: status, body: response}} when status in 200..299 and is_map(response) ->
        {:ok, response}

      {:ok, %{status: status, body: response}} ->
        if status in [401, 403],
          do: {:error, :invalid_token},
          else: {:error, api_error(status, response)}

      {:error, error} ->
        {:error, Exception.message(error)}
    end
  end

  defp api_error(status, body) do
    message = if is_map(body), do: body["message"] || body["code"], else: nil
    "Notion error (#{status}): #{message || "tidak diketahui"}"
  end

  defp normalize_result(result) when is_map(result) do
    %{
      "id" => result["id"],
      "object" => result["object"],
      "title" => page_title(result),
      "url" => result["url"],
      "lastEdited" => result["last_edited_time"]
    }
  end

  defp normalize_result(_), do: %{}

  defp page_title(page) when is_map(page) do
    properties = if is_map(page["properties"]), do: page["properties"], else: %{}

    from_properties =
      properties
      |> Map.values()
      |> Enum.filter(fn property -> is_map(property) and property["type"] == "title" end)
      |> Enum.flat_map(fn property -> List.wrap(property["title"]) end)
      |> rich_text_plain()

    cond do
      from_properties != "" -> from_properties
      is_list(page["title"]) -> rich_text_plain(page["title"])
      true -> page["id"] || "Untitled"
    end
  end

  defp block_text(block) when is_map(block) do
    type = block["type"] || "paragraph"
    payload = if is_map(block[type]), do: block[type], else: %{}
    text = rich_text_plain(payload["rich_text"])

    cond do
      type == "divider" -> "---"
      type == "child_page" -> "[halaman] #{payload["title"] || ""}"
      text == "" -> nil
      type in ["heading_1", "heading_2", "heading_3"] -> "# #{text}"
      type == "bulleted_list_item" -> "- #{text}"
      type == "numbered_list_item" -> "1. #{text}"
      type == "to_do" -> if(payload["checked"] == true, do: "[x] ", else: "[ ] ") <> text
      type == "code" -> "```\n#{text}\n```"
      true -> text
    end
  end

  defp block_text(_), do: nil

  defp rich_text_plain(rich_text) when is_list(rich_text) do
    Enum.map_join(rich_text, "", fn part ->
      if is_map(part), do: part["plain_text"] || get_in(part, ["text", "content"]) || "", else: ""
    end)
  end

  defp rich_text_plain(_), do: ""

  defp content_blocks(content) do
    content
    |> to_string()
    |> String.split(~r/\n{2,}/, trim: true)
    |> Enum.take(50)
    |> Enum.map(fn text ->
      %{
        "object" => "block",
        "type" => "paragraph",
        "paragraph" => %{"rich_text" => [rich_text(String.slice(text, 0, 2000))]}
      }
    end)
  end

  defp rich_text(text) do
    %{"type" => "text", "text" => %{"content" => String.slice(to_string(text), 0, 2000)}}
  end

  defp normalize_id(value) do
    id = value |> to_string() |> String.trim()
    if id == "", do: nil, else: id
  end

  defp trimmed(value) do
    text = value |> to_string() |> String.trim()
    if text == "", do: nil, else: text
  end

  defp base_url do
    Application.get_env(:anticeil_chat_api, :notion_api_base, @default_base_url)
  end

  defp http_options do
    Application.get_env(:anticeil_chat_api, :notion_http_options, [])
  end
end
