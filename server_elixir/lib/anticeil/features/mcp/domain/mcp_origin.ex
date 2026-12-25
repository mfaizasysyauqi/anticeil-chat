defmodule Anticeil.Features.Mcp.Domain.McpOrigin do
  import Plug.Conn

  alias Anticeil.Config.Env

  def from_conn(conn) do
    configured = String.trim(System.get_env("MCP_OAUTH_ISSUER") || "")

    if configured != "" do
      String.replace(configured, ~r/\/+$/, "")
    else
      host =
        (List.first(get_req_header(conn, "x-forwarded-host")) ||
           List.first(get_req_header(conn, "host")) ||
           to_string(conn.host))
        |> to_string()
        |> String.split(",")
        |> List.first()
        |> String.trim()

      proto =
        case List.first(get_req_header(conn, "x-forwarded-proto")) do
          "https" <> _ -> "https"
          "http" <> _ -> if local_host?(host), do: "http", else: "https"
          _ -> if local_host?(host), do: to_string(conn.scheme), else: "https"
        end

      if host == "", do: Env.frontend_url(), else: "#{proto}://#{host}"
    end
  end

  defp local_host?(host) do
    String.starts_with?(host, ["localhost", "127.0.0.1", "[::1]"])
  end
end
