defmodule Anticeil.Features.Connectors.Presentation.Controllers.McpServersController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Config.Env
  alias Anticeil.Features.Community.Data.Engine.McpServers

  def index(conn, _params) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      json(conn, %{success: true, servers: McpServers.list(user_id)})
    else
      {:error, conn} -> conn
    end
  end

  def create(conn, body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case McpServers.create(user_id, body) do
        {:ok, server, meta} ->
          json(conn, %{
            success: true,
            server: server,
            authorizeUrl: meta["authorizeUrl"]
          })

        {:error, message} ->
          conn
          |> put_status(400)
          |> json(%{success: false, message: to_string(message)})
      end
    else
      {:error, conn} -> conn
    end
  end

  def oauth_start(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case McpServers.start_oauth(user_id, id) do
        {:ok, authorize_url} ->
          json(conn, %{success: true, authorizeUrl: authorize_url})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Server MCP tidak ditemukan."})

        {:error, message} ->
          conn
          |> put_status(400)
          |> json(%{success: false, message: to_string(message)})
      end
    else
      {:error, conn} -> conn
    end
  end

  def oauth_callback(conn, params) do
    error = params["error"]
    state = params["state"] |> to_string()
    code = params["code"]

    if error not in [nil, ""] do
      render_oauth_result(
        conn,
        200,
        %{"type" => "ANTICEIL_MCP_OAUTH_ERROR", "error" => to_string(error)},
        Env.frontend_url()
      )
    else
      case McpServers.complete_oauth(state, code) do
        {:ok, server, origin} ->
          render_oauth_result(
            conn,
            200,
            %{
              "type" => "ANTICEIL_MCP_OAUTH",
              "serverId" => server["id"],
              "name" => server["name"]
            },
            origin
          )

        {:error, message, origin} ->
          render_oauth_result(
            conn,
            400,
            %{"type" => "ANTICEIL_MCP_OAUTH_ERROR", "error" => to_string(message)},
            origin
          )
      end
    end
  end

  def oauth_disconnect(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case McpServers.disconnect_oauth(user_id, id) do
        :ok ->
          json(conn, %{success: true})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Server MCP tidak ditemukan."})
      end
    else
      {:error, conn} -> conn
    end
  end

  def test(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case McpServers.test(user_id, id) do
        {:ok, server} ->
          json(conn, %{success: true, server: server})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Server MCP tidak ditemukan."})

        {:error, message} ->
          conn
          |> put_status(400)
          |> json(%{success: false, message: "Gagal terhubung: #{message}"})
      end
    else
      {:error, conn} -> conn
    end
  end

  def delete(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      McpServers.delete(user_id, id)
      json(conn, %{success: true})
    else
      {:error, conn} -> conn
    end
  end

  def call_tool(conn, %{"id" => id} = body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case McpServers.call_tool(user_id, id, body["tool"], body["arguments"]) do
        {:ok, result} ->
          json(conn, %{success: true, result: result})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Server MCP tidak ditemukan."})

        {:error, message} ->
          conn |> put_status(502) |> json(%{success: false, message: to_string(message)})
      end
    else
      {:error, conn} -> conn
    end
  end

  defp render_oauth_result(conn, status, payload, origin) do
    target_origin = safe_json_for_inline_script(origin)
    payload_json = safe_json_for_inline_script(payload)

    title =
      if payload["type"] == "ANTICEIL_MCP_OAUTH",
        do: "Server MCP Terhubung",
        else: "Gagal Menghubungkan Server MCP"

    message = payload["error"] || "Jendela ini akan tertutup otomatis..."

    html(
      conn,
      status,
      """
      <html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center;max-width:420px"><h3>#{escape_html_text(title)}</h3><p style="color:#a1a1aa;font-size:13px">#{escape_html_text(message)}</p></div><script>try{const payload=#{payload_json};try{new BroadcastChannel('anticeil_mcp_oauth').postMessage(payload);}catch(e){}try{window.opener&&window.opener.postMessage(payload,#{target_origin});}catch(e){}}catch(e){}setTimeout(()=>window.close(),350);</script></body></html>
      """
    )
  end

  defp escape_html_text(value) do
    value
    |> to_string()
    |> String.replace("&", "&amp;")
    |> String.replace("<", "&lt;")
    |> String.replace(">", "&gt;")
    |> String.replace("\"", "&quot;")
    |> String.replace("'", "&#39;")
  end

  defp safe_json_for_inline_script(data) do
    data
    |> Jason.encode!()
    |> String.replace("<", "\\u003c")
    |> String.replace(">", "\\u003e")
    |> String.replace("&", "\\u0026")
    |> String.replace("\u2028", "\\u2028")
    |> String.replace("\u2029", "\\u2029")
  end

  defp html(conn, status, body) do
    conn
    |> put_resp_content_type("text/html")
    |> send_resp(status, body)
  end
end
