defmodule AnticeilWeb.McpServersTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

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

    assert {:ok, server} =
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

    assert {:ok, server} =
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

    assert {:ok, server} =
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

    assert {:ok, server} =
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
end
