defmodule Anticeil.Features.Connectors.Data.Clients.McpClient do
  @protocol_version "2025-03-26"
  @timeout 15_000
  @max_body_bytes 1_000_000

  def probe(url) do
    with {:ok, safe_url} <- validate_url(url) do
      initialize_session(safe_url, [])
    end
  end

  def list_tools(url, headers) do
    with {:ok, safe_url} <- validate_url(url),
         {:ok, session_id} <- initialize_session(safe_url, headers),
         {:ok, result, _headers} <-
           rpc(safe_url, headers, session_id, "tools/list", %{}, 2) do
      tools =
        result
        |> Map.get("tools", [])
        |> List.wrap()
        |> Enum.map(&normalize_tool/1)

      {:ok, %{"tools" => tools, "protocolVersion" => @protocol_version}}
    end
  end

  def call_tool(url, headers, tool_name, arguments) do
    arguments = if is_map(arguments), do: arguments, else: %{}

    with {:ok, safe_url} <- validate_url(url),
         {:ok, session_id} <- initialize_session(safe_url, headers),
         {:ok, result, _headers} <-
           rpc(
             safe_url,
             headers,
             session_id,
             "tools/call",
             %{"name" => tool_name, "arguments" => arguments},
             3
           ) do
      {:ok, normalize_call_result(result)}
    end
  end

  def validate_url(raw) do
    uri = raw |> to_string() |> String.trim() |> URI.parse()
    host = uri.host
    scheme = uri.scheme

    cond do
      host in [nil, ""] ->
        {:error, "URL server MCP tidak valid."}

      scheme not in ["http", "https"] ->
        {:error, "URL server MCP harus HTTPS."}

      true ->
        case host_addresses(host) do
          {:error, message} ->
            {:error, message}

          {:ok, addresses} ->
            private = local_host?(host) or Enum.any?(addresses, &private_ip?/1)

            cond do
              private and allow_private_hosts?() ->
                {:ok, URI.to_string(uri)}

              private ->
                {:error, "URL menuju alamat privat atau lokal tidak diizinkan."}

              scheme == "http" ->
                {:error, "Gunakan HTTPS untuk server MCP."}

              true ->
                {:ok, URI.to_string(uri)}
            end
        end
    end
  end

  defp initialize_session(url, headers) do
    with {:ok, _result, response_headers} <-
           rpc(
             url,
             headers,
             nil,
             "initialize",
             %{
               "protocolVersion" => @protocol_version,
               "capabilities" => %{},
               "clientInfo" => %{"name" => "Anticeil Atlas", "version" => "1.0.0"}
             },
             1
           ) do
      session_id = header_value(response_headers, "mcp-session-id")
      _ = notification(url, headers, session_id, "notifications/initialized")
      {:ok, session_id}
    end
  end

  defp rpc(url, headers, session_id, method, params, id) do
    payload = %{"jsonrpc" => "2.0", "id" => id, "method" => method, "params" => params}

    case post_json(url, headers, session_id, payload) do
      {:ok, response} ->
        case parse_response(response) do
          {:ok, result} -> {:ok, result, response.headers}
          {:error, message} -> {:error, message}
          nil -> {:error, "Respons MCP tidak valid."}
        end

      error ->
        error
    end
  end

  defp notification(url, headers, session_id, method) do
    payload = %{"jsonrpc" => "2.0", "method" => method}
    post_json(url, headers, session_id, payload)
  end

  defp post_json(url, headers, session_id, payload) do
    all_headers =
      [
        {"content-type", "application/json"},
        {"accept", "application/json, text/event-stream"}
      ] ++
        headers ++
        if(session_id in [nil, ""], do: [], else: [{"mcp-session-id", session_id}])

    options =
      [
        headers: all_headers,
        json: payload,
        retry: false,
        redirect: false,
        receive_timeout: @timeout
      ] ++ http_options()

    case Req.post(url, options) do
      {:ok, %{status: status} = response} when status in 200..299 ->
        body = response.body

        body_size =
          cond do
            is_binary(body) -> byte_size(body)
            is_map(body) -> body |> Jason.encode!() |> byte_size()
            true -> 0
          end

        if body_size > @max_body_bytes,
          do: {:error, "Respons MCP terlalu besar."},
          else: {:ok, response}

      {:ok, %{status: 401} = response} ->
        {:error, {:unauthorized, response.headers}}

      {:ok, %{status: status, body: body}} ->
        {:error, "MCP HTTP #{status}: #{error_text(body)}"}

      {:error, error} ->
        {:error, Exception.message(error)}
    end
  end

  defp parse_response(response) do
    content_type = header_value(response.headers, "content-type") || ""
    body = response.body

    if String.contains?(content_type, "text/event-stream") do
      body
      |> sse_payloads()
      |> Enum.find_value(&jsonrpc_payload/1)
    else
      case body do
        %{} = map -> jsonrpc_payload(map)
        binary when is_binary(binary) -> binary |> decode_json() |> jsonrpc_payload()
        _ -> nil
      end
    end
  end

  defp sse_payloads(body) do
    body
    |> to_string()
    |> String.split(~r/\r?\n/)
    |> Enum.filter(&String.starts_with?(&1, "data:"))
    |> Enum.map(fn line -> line |> String.replace_prefix("data:", "") |> String.trim() end)
    |> Enum.reject(&(&1 == ""))
    |> Enum.map(&decode_json/1)
  end

  defp decode_json(value) do
    case Jason.decode(value) do
      {:ok, map} when is_map(map) -> map
      _ -> nil
    end
  end

  defp jsonrpc_payload(%{"error" => error}) when is_map(error),
    do: {:error, to_string(error["message"] || "MCP error")}

  defp jsonrpc_payload(%{"result" => result}), do: {:ok, result}
  defp jsonrpc_payload(_payload), do: nil

  defp normalize_tool(tool) when is_map(tool) do
    %{
      "name" => to_string(tool["name"] || ""),
      "description" => to_string(tool["description"] || ""),
      "inputSchema" =>
        if(is_map(tool["inputSchema"]),
          do: tool["inputSchema"],
          else: %{"type" => "object", "properties" => %{}}
        )
    }
  end

  defp normalize_tool(_tool), do: %{}

  defp normalize_call_result(result) when is_map(result) do
    text =
      result
      |> Map.get("content", [])
      |> List.wrap()
      |> Enum.filter(&is_map/1)
      |> Enum.map(& &1["text"])
      |> Enum.reject(&is_nil/1)
      |> Enum.join("\n")

    %{"text" => text, "isError" => result["isError"] == true}
  end

  defp normalize_call_result(_result), do: %{"text" => "", "isError" => true}

  defp error_text(body) when is_map(body) do
    to_string(body["error"] || body["message"] || Jason.encode!(body))
  end

  defp error_text(body), do: body |> to_string() |> String.slice(0, 300)

  defp header_value(headers, name) when is_map(headers) do
    case Map.get(headers, name) do
      [value | _] -> value
      value when is_binary(value) -> value
      _ -> nil
    end
  end

  defp header_value(_headers, _name), do: nil

  defp local_host?(host),
    do: String.downcase(to_string(host)) in ["localhost", "127.0.0.1", "::1"]

  defp host_addresses(host) do
    charlist = to_charlist(host)

    v4 =
      case :inet.getaddrs(charlist, :inet) do
        {:ok, addresses} -> addresses
        {:error, _} -> []
      end

    v6 =
      case :inet.getaddrs(charlist, :inet6) do
        {:ok, addresses} -> addresses
        {:error, _} -> []
      end

    case v4 ++ v6 do
      [] -> {:error, "Host server MCP tidak dapat di-resolve."}
      addresses -> {:ok, addresses}
    end
  end

  defp private_ip?({127, _, _, _}), do: true
  defp private_ip?({10, _, _, _}), do: true
  defp private_ip?({172, second, _, _}) when second in 16..31, do: true
  defp private_ip?({192, 168, _, _}), do: true
  defp private_ip?({169, 254, _, _}), do: true
  defp private_ip?({100, second, _, _}) when second in 64..127, do: true
  defp private_ip?({0, _, _, _}), do: true
  defp private_ip?({0, 0, 0, 0, 0, 0, 0, 0}), do: true
  defp private_ip?({0, 0, 0, 0, 0, 0, 0, 1}), do: true

  defp private_ip?({0, 0, 0, 0, 0, 0xFFFF, a, b}) do
    private_ip?(
      {Bitwise.bsr(a, 8), Bitwise.band(a, 255), Bitwise.bsr(b, 8), Bitwise.band(b, 255)}
    )
  end

  defp private_ip?({first, _, _, _, _, _, _, _}) when first in 0xFC..0xFD, do: true

  defp private_ip?({0xFE, second, _, _, _, _, _, _}) when Bitwise.band(second, 0xC0) == 0x80,
    do: true

  defp private_ip?(_), do: false

  defp allow_private_hosts? do
    Application.get_env(:anticeil_chat_api, :mcp_allow_private_hosts, false)
  end

  defp http_options do
    Application.get_env(:anticeil_chat_api, :mcp_http_options, [])
  end
end
