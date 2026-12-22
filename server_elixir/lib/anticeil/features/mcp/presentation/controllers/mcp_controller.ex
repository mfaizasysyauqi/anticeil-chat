defmodule Anticeil.Features.Mcp.Presentation.Controllers.McpController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Mcp.Domain.{McpOrigin, McpTools}

  @server_name "anticeil"
  @server_version "0.1.0"
  @fallback_protocol_version "2025-06-18"

  @instructions """
  Anticeil workspace tools. Discover before acting: anticeil_list_colonies, then anticeil_list_channels with a colonyId, then anticeil_get_messages or the thread tools. Every tool runs as the connected Anticeil account and is read-only in this version.
  """

  def handle(conn, _params) do
    user_id = principal_user_id(conn.assigns[:principal])

    if user_id in ["", "me", "default-user"] do
      origin = Anticeil.Features.Mcp.Domain.McpOrigin.from_conn(conn)

      conn
      |> put_resp_header(
        "www-authenticate",
        "Bearer resource_metadata=\"#{origin}/.well-known/oauth-protected-resource\""
      )
      |> put_status(401)
      |> json(error_body(nil, -32001, "Authentication required"))
    else
      payload = conn.body_params

      if is_map(payload) or is_list(payload) do
        respond(conn, payload, conn.assigns[:principal] || %{})
      else
        conn
        |> put_status(400)
        |> json(error_body(nil, -32700, "Parse error"))
      end
    end
  end

  def method_not_allowed(conn, _params) do
    conn
    |> put_resp_header("allow", "POST")
    |> put_status(405)
    |> json(error_body(nil, -32000, "Method not allowed"))
  end

  defp respond(conn, %{"method" => "initialize"} = message, principal) do
    origin = McpOrigin.from_conn(conn)

    conn
    |> put_resp_header("mcp-session-id", new_session_id())
    |> mcp_reply(handle_message(message, principal, origin))
  end

  defp respond(conn, payload, principal) when is_list(payload) do
    origin = McpOrigin.from_conn(conn)

    responses =
      payload
      |> Enum.map(&handle_message(&1, principal, origin))
      |> Enum.reject(&is_nil/1)

    if responses == [] do
      send_resp(conn, 202, "")
    else
      mcp_reply(conn, responses)
    end
  end

  defp respond(conn, payload, principal) do
    origin = McpOrigin.from_conn(conn)

    case handle_message(payload, principal, origin) do
      nil -> send_resp(conn, 202, "")
      {:http_error, status, body} -> conn |> put_status(status) |> json(body)
      response -> mcp_reply(conn, response)
    end
  end

  defp mcp_reply(conn, responses) when is_list(responses) do
    conn
    |> put_resp_header("content-type", "text/event-stream")
    |> put_resp_header("cache-control", "no-cache")
    |> send_chunked(200)
    |> chunk_body(Enum.map_join(responses, &sse_event/1))
  end

  defp mcp_reply(conn, response) do
    conn
    |> put_resp_header("content-type", "text/event-stream")
    |> put_resp_header("cache-control", "no-cache")
    |> send_chunked(200)
    |> chunk_body(sse_event(response))
  end

  defp chunk_body(conn, body) do
    case chunk(conn, body) do
      {:ok, conn} -> conn
      {:error, _reason} -> conn
    end
  end

  defp sse_event(payload), do: "event: message\ndata: #{Jason.encode!(payload)}\n\n"

  defp handle_message(message, principal, origin) when is_map(message) do
    method = message["method"]
    id = message["id"]
    notification = not Map.has_key?(message, "id")

    cond do
      not is_binary(method) ->
        error_body(id, -32600, "Invalid Request")

      notification ->
        nil

      method == "initialize" ->
        result_body(id, initialize_result(message, origin))

      method == "server/discover" ->
        {:http_error, 400,
         error_body(
           id,
           -32601,
           "server/discover is not supported; this server implements MCP 2025-06-18"
         )}

      method == "ping" ->
        result_body(id, %{})

      method == "tools/list" ->
        result_body(id, %{"tools" => McpTools.list(principal)})

      method == "tools/call" ->
        tools_call(id, message["params"], principal)

      true ->
        error_body(id, -32601, "Method not found: #{method}")
    end
  end

  defp handle_message(_message, _principal, _origin),
    do: error_body(nil, -32600, "Invalid Request")

  defp initialize_result(message, origin) do
    requested = get_in(message, ["params", "protocolVersion"])

    server_info =
      %{"name" => @server_name, "title" => "Anticeil", "version" => @server_version}
      |> with_origin(origin)
      |> with_icons(origin)

    %{
      "protocolVersion" => protocol_version(requested),
      "capabilities" => %{"tools" => %{"listChanged" => false}},
      "serverInfo" => server_info,
      "instructions" => @instructions
    }
  end

  defp with_origin(server_info, origin) when is_binary(origin) and origin != "" do
    Map.put(server_info, "websiteUrl", origin)
  end

  defp with_origin(server_info, _origin), do: server_info

  defp with_icons(server_info, origin) when is_binary(origin) and origin != "" do
    Map.put(server_info, "icons", [
      %{"src" => "#{origin}/logo.svg", "mimeType" => "image/svg+xml", "sizes" => ["any"]}
    ])
  end

  defp with_icons(server_info, _origin), do: server_info

  defp tools_call(id, params, principal) when is_map(params) do
    name = to_string(params["name"] || "")
    arguments = if is_map(params["arguments"]), do: params["arguments"], else: %{}

    case McpTools.call(name, arguments, principal) do
      {:ok, result} ->
        result_body(id, result)

      {:error, message} ->
        result_body(id, %{
          "content" => [%{"type" => "text", "text" => to_string(message)}],
          "isError" => true
        })
    end
  end

  defp tools_call(id, _params, _principal), do: error_body(id, -32602, "Invalid params")

  defp protocol_version(requested) when is_binary(requested) do
    if Regex.match?(~r/^\d{4}-\d{2}-\d{2}$/, requested),
      do: requested,
      else: @fallback_protocol_version
  end

  defp protocol_version(_requested), do: @fallback_protocol_version

  defp result_body(id, result), do: %{"jsonrpc" => "2.0", "id" => id, "result" => result}

  defp error_body(id, code, message) do
    %{"jsonrpc" => "2.0", "id" => id, "error" => %{"code" => code, "message" => message}}
  end

  defp new_session_id,
    do: :crypto.strong_rand_bytes(16) |> Base.url_encode64(padding: false)
end
