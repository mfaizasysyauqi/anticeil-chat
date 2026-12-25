defmodule AnticeilWeb.McpServersTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.Kv
  alias Anticeil.Features.Community.Data.Engine.McpServers

  setup do
    Application.put_env(:anticeil_chat_api, :mcp_allow_private_hosts, true)
    Application.put_env(:anticeil_chat_api, :mcp_http_options, plug: {Req.Test, __MODULE__})

    on_exit(fn ->
      Application.delete_env(:anticeil_chat_api, :mcp_allow_private_hosts)
      Application.delete_env(:anticeil_chat_api, :mcp_http_options)
    end)

    :ok
  end

  test "creates a server, discovers tools and hides header values" do
    user_id = "u_#{System.unique_integer([:positive])}"
    stub_mcp_server()

    assert {:ok, server, _meta} =
             McpServers.create(user_id, %{
               "name" => "Server Lokal",
               "url" => "http://localhost:8080/mcp",
               "headers" => [%{"key" => "authorization", "value" => "Bearer mcp-token"}]
             })

    assert server["name"] == "Server Lokal"
    assert server["headerKeys"] == ["authorization"]
    refute Map.has_key?(server, "headers")
    assert [%{"name" => "echo", "description" => "Echo a message"}] = server["tools"]

    assert [listed] = McpServers.list(user_id)
    assert listed["id"] == server["id"]
    refute Map.has_key?(listed, "headers")
  end

  test "rejects blocked headers" do
    user_id = "u_#{System.unique_integer([:positive])}"

    assert {:error, message} =
             McpServers.create(user_id, %{
               "name" => "Server",
               "url" => "http://localhost:8080/mcp",
               "headers" => [%{"key" => "host", "value" => "evil.example.com"}]
             })

    assert message =~ "Header"
  end

  test "reports an unreachable server" do
    user_id = "u_#{System.unique_integer([:positive])}"

    Req.Test.stub(__MODULE__, fn conn ->
      conn |> Plug.Conn.put_status(500) |> Req.Test.json(%{"error" => "boom"})
    end)

    assert {:error, message} =
             McpServers.create(user_id, %{
               "name" => "Server Rusak",
               "url" => "http://localhost:8080/mcp"
             })

    assert message =~ "Gagal terhubung"
    assert McpServers.list(user_id) == []
  end

  test "refreshes tools with test/2" do
    user_id = "u_#{System.unique_integer([:positive])}"
    stub_mcp_server()

    assert {:ok, server, _meta} =
             McpServers.create(user_id, %{
               "name" => "Server",
               "url" => "http://localhost:8080/mcp"
             })

    assert {:ok, refreshed} = McpServers.test(user_id, server["id"])
    assert [%{"name" => "echo"}] = refreshed["tools"]
  end

  test "calls a tool on the stored server" do
    user_id = "u_#{System.unique_integer([:positive])}"
    stub_mcp_server()

    assert {:ok, server, _meta} =
             McpServers.create(user_id, %{
               "name" => "Server",
               "url" => "http://localhost:8080/mcp",
               "headers" => [%{"key" => "authorization", "value" => "Bearer mcp-token"}]
             })

    assert {:ok, result} =
             McpServers.call_tool(user_id, server["id"], "echo", %{"message" => "hai"})

    assert result["text"] == "Echo: hai"
    assert result["isError"] == false
  end

  test "deletes a server" do
    user_id = "u_#{System.unique_integer([:positive])}"
    stub_mcp_server()

    assert {:ok, server, _meta} =
             McpServers.create(user_id, %{
               "name" => "Server",
               "url" => "http://localhost:8080/mcp"
             })

    assert :ok = McpServers.delete(user_id, server["id"])
    assert McpServers.list(user_id) == []
  end

  test "returns not_found when the server is unknown" do
    user_id = "u_#{System.unique_integer([:positive])}"
    assert {:error, :not_found} = McpServers.test(user_id, "mcp_missing")
    assert {:error, :not_found} = McpServers.call_tool(user_id, "mcp_missing", "echo", %{})
  end

  test "starts OAuth, registers a client, and completes the callback" do
    user_id = "u_#{System.unique_integer([:positive])}"
    stub_oauth_mcp_server()

    assert {:ok, server, %{"authorizeUrl" => authorize_url}} =
             McpServers.create(user_id, %{
               "name" => "OAuth Server",
               "url" => "http://localhost:8080/mcp",
               "authType" => "oauth"
             })

    assert server["authType"] == "oauth"
    assert server["status"] == "pending"

    query = authorize_url |> URI.parse() |> Map.fetch!(:query) |> URI.decode_query()
    assert query["client_id"] == "client-abc"
    assert query["code_challenge_method"] == "S256"
    assert query["redirect_uri"] == McpServers.callback_url()

    assert {:ok, completed, _origin} = McpServers.complete_oauth(query["state"], "code-123")
    assert completed["status"] == "connected"
    assert [%{"name" => "echo"}] = completed["tools"]

    assert [listed] = McpServers.list(user_id)
    refute Map.has_key?(listed, "accessToken")
    refute Map.has_key?(listed, "refreshToken")
    refute Map.has_key?(listed, "clientSecret")
  end

  test "rejects OAuth state that is unknown or already used" do
    assert {:error, _message, _origin} = McpServers.complete_oauth("missing-state", "code")
  end

  test "removes the server when OAuth discovery finds no auth requirement" do
    user_id = "u_#{System.unique_integer([:positive])}"
    stub_mcp_server()

    assert {:error, message} =
             McpServers.create(user_id, %{
               "name" => "Tanpa OAuth",
               "url" => "http://localhost:8080/mcp",
               "authType" => "oauth"
             })

    assert message =~ "tidak meminta OAuth"
    assert McpServers.list(user_id) == []
  end

  test "reads servers stored under the legacy key" do
    user_id = "u_#{System.unique_integer([:positive])}"

    Kv.set("custom_mcp_servers_#{user_id}", [
      %{
        "id" => "mcp_old",
        "name" => "Lama",
        "url" => "http://localhost:8080/mcp",
        "headers" => []
      }
    ])

    assert [server] = McpServers.list(user_id)
    assert server["id"] == "mcp_old"
  end

  defp stub_mcp_server do
    Req.Test.stub(__MODULE__, fn conn ->
      assert Plug.Conn.get_req_header(conn, "mcp-session-id") == [] or
               Plug.Conn.get_req_header(conn, "mcp-session-id") == ["sess-1"]

      {:ok, raw, conn} = Plug.Conn.read_body(conn)
      payload = Jason.decode!(raw)

      case payload["method"] do
        "initialize" ->
          conn
          |> Plug.Conn.put_resp_header("mcp-session-id", "sess-1")
          |> Req.Test.json(%{
            "jsonrpc" => "2.0",
            "id" => payload["id"],
            "result" => %{
              "protocolVersion" => "2025-03-26",
              "serverInfo" => %{"name" => "stub"}
            }
          })

        "notifications/initialized" ->
          Plug.Conn.send_resp(conn, 202, "")

        "tools/list" ->
          Req.Test.json(conn, %{
            "jsonrpc" => "2.0",
            "id" => payload["id"],
            "result" => %{
              "tools" => [
                %{
                  "name" => "echo",
                  "description" => "Echo a message",
                  "inputSchema" => %{
                    "type" => "object",
                    "properties" => %{"message" => %{"type" => "string"}}
                  }
                }
              ]
            }
          })

        "tools/call" ->
          arguments = payload["params"]["arguments"]

          Req.Test.json(conn, %{
            "jsonrpc" => "2.0",
            "id" => payload["id"],
            "result" => %{
              "content" => [%{"type" => "text", "text" => "Echo: #{arguments["message"]}"}],
              "isError" => false
            }
          })
      end
    end)
  end

  defp stub_oauth_mcp_server do
    Req.Test.stub(__MODULE__, fn conn ->
      case conn.request_path do
        "/.well-known/oauth-protected-resource/mcp" ->
          Req.Test.json(conn, %{
            "resource" => "http://localhost:8080/mcp",
            "authorization_servers" => ["http://localhost:9090"],
            "scopes_supported" => ["mcp:read"]
          })

        "/.well-known/oauth-authorization-server" ->
          Req.Test.json(conn, %{
            "issuer" => "http://localhost:9090",
            "authorization_endpoint" => "http://localhost:9090/authorize",
            "token_endpoint" => "http://localhost:9090/token",
            "registration_endpoint" => "http://localhost:9090/register",
            "code_challenge_methods_supported" => ["S256"],
            "token_endpoint_auth_methods_supported" => ["none"]
          })

        "/register" ->
          conn |> Plug.Conn.put_status(201) |> Req.Test.json(%{"client_id" => "client-abc"})

        "/token" ->
          Req.Test.json(conn, %{
            "access_token" => "access-1",
            "refresh_token" => "refresh-1",
            "expires_in" => 3600,
            "token_type" => "Bearer"
          })

        "/mcp" ->
          oauth_mcp_endpoint(conn)

        _ ->
          Plug.Conn.send_resp(conn, 404, "not found")
      end
    end)
  end

  defp oauth_mcp_endpoint(conn) do
    {:ok, raw, conn} = Plug.Conn.read_body(conn)
    payload = Jason.decode!(raw)
    authorized = Plug.Conn.get_req_header(conn, "authorization") == ["Bearer access-1"]

    cond do
      not authorized ->
        conn
        |> Plug.Conn.put_resp_header(
          "www-authenticate",
          "Bearer resource_metadata=\"http://localhost:8080/.well-known/oauth-protected-resource/mcp\""
        )
        |> Plug.Conn.put_status(401)
        |> Req.Test.json(%{"error" => "unauthorized"})

      payload["method"] == "initialize" ->
        conn
        |> Plug.Conn.put_resp_header("mcp-session-id", "sess-oauth")
        |> Req.Test.json(%{
          "jsonrpc" => "2.0",
          "id" => payload["id"],
          "result" => %{
            "protocolVersion" => "2025-03-26",
            "serverInfo" => %{"name" => "stub-oauth"}
          }
        })

      payload["method"] == "notifications/initialized" ->
        Plug.Conn.send_resp(conn, 202, "")

      payload["method"] == "tools/list" ->
        Req.Test.json(conn, %{
          "jsonrpc" => "2.0",
          "id" => payload["id"],
          "result" => %{
            "tools" => [
              %{
                "name" => "echo",
                "description" => "Echo a message",
                "inputSchema" => %{
                  "type" => "object",
                  "properties" => %{"message" => %{"type" => "string"}}
                }
              }
            ]
          }
        })
    end
  end
end
