defmodule Anticeil.Features.Community.Data.Engine.McpServers do
  alias Anticeil.Core.{Kv, Time}
  alias Anticeil.Features.Connectors.Data.Clients.McpClient

  @blocked_headers [
    "host",
    "content-length",
    "transfer-encoding",
    "connection",
    "accept",
    "content-type"
  ]

  def list(user_id) do
    user_id |> load_raw() |> Enum.map(&public_view/1)
  end

  def create(user_id, body) do
    name = trimmed(body["name"])
    url = trimmed(body["url"] || body["serverUrl"])
    headers = normalize_headers(body["headers"])

    cond do
      name == nil ->
        {:error, "Nama server MCP wajib diisi."}

      url == nil ->
        {:error, "URL server MCP wajib diisi."}

      Enum.any?(headers, &invalid_header?/1) ->
        {:error, "Header tidak valid atau tidak diizinkan."}

      true ->
        case McpClient.list_tools(url, header_pairs(headers)) do
          {:ok, info} ->
            now = Time.now_iso()

            server = %{
              "id" => "mcp_#{:crypto.strong_rand_bytes(6) |> Base.encode16(case: :lower)}",
              "name" => name,
              "url" => url,
              "headers" => headers,
              "tools" => info["tools"],
              "protocolVersion" => info["protocolVersion"],
              "lastCheckedAt" => now,
              "lastError" => nil,
              "createdAt" => now
            }

            persist(user_id, [server | load_raw(user_id)])
            {:ok, public_view(server)}

          {:error, message} ->
            {:error, "Gagal terhubung ke server MCP: #{message}"}
        end
    end
  end

  def test(user_id, id) do
    case find(user_id, id) do
      nil ->
        {:error, :not_found}

      server ->
        case McpClient.list_tools(server["url"], header_pairs(server["headers"] || [])) do
          {:ok, info} ->
            updated =
              Map.merge(server, %{
                "tools" => info["tools"],
                "protocolVersion" => info["protocolVersion"],
                "lastCheckedAt" => Time.now_iso(),
                "lastError" => nil
              })

            replace(user_id, updated)
            {:ok, public_view(updated)}

          {:error, message} ->
            updated =
              Map.merge(server, %{
                "lastError" => to_string(message),
                "lastCheckedAt" => Time.now_iso()
              })

            replace(user_id, updated)
            {:error, message}
        end
    end
  end

  def delete(user_id, id) do
    persist(user_id, Enum.reject(load_raw(user_id), &(&1["id"] == id)))
    :ok
  end

  def call_tool(user_id, id, tool_name, arguments) do
    case find(user_id, id) do
      nil ->
        {:error, :not_found}

      server ->
        McpClient.call_tool(
          server["url"],
          header_pairs(server["headers"] || []),
          to_string(tool_name || ""),
          arguments
        )
    end
  end

  def public_view(server) do
    headers = if is_list(server["headers"]), do: server["headers"], else: []

    server
    |> Map.drop(["headers"])
    |> Map.put("headerKeys", Enum.map(headers, & &1["key"]))
  end

  defp persist(user_id, servers), do: Kv.set(key(user_id), servers)

  defp load_raw(user_id) do
    case Kv.get(key(user_id), []) do
      list when is_list(list) -> Enum.filter(list, &is_map/1)
      _ -> []
    end
  end

  defp find(user_id, id), do: Enum.find(load_raw(user_id), &(&1["id"] == id))

  defp replace(user_id, server) do
    persist(
      user_id,
      Enum.map(load_raw(user_id), fn item ->
        if item["id"] == server["id"], do: server, else: item
      end)
    )
  end

  defp key(user_id), do: "custom_mcp_servers_#{user_id}"

  defp normalize_headers(raw) when is_list(raw) do
    raw
    |> Enum.filter(&is_map/1)
    |> Enum.map(fn item ->
      %{
        "key" => item["key"] |> to_string() |> String.trim(),
        "value" => item["value"] |> to_string() |> String.trim()
      }
    end)
    |> Enum.reject(&(&1["key"] == ""))
  end

  defp normalize_headers(_raw), do: []

  defp header_pairs(headers) do
    Enum.map(headers, fn header -> {header["key"], header["value"]} end)
  end

  defp invalid_header?(%{"key" => key, "value" => value}) do
    down = String.downcase(key)

    down in @blocked_headers or String.contains?(key, [":", " ", "\r", "\n", "\t"]) or
      String.contains?(value, ["\r", "\n"])
  end

  defp trimmed(value) do
    text = value |> to_string() |> String.trim()
    if text == "", do: nil, else: text
  end
end
