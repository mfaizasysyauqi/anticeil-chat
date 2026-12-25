defmodule AnticeilWeb.McpEndpointTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Auth.Data.ApiKeys

  setup do
    ApiKeys.ensure_table()
    Anticeil.Repo.query!("DELETE FROM anticeil_api_keys")
    :ok
  end

  test "initialize, tools/list and tools/call over MCP with an API key" do
    session = sign_up("mcp-endpoint@example.com")
    raw_key = create_api_key(session["token"])

    init =
      mcp(
        %{
          "jsonrpc" => "2.0",
          "id" => 1,
          "method" => "initialize",
          "params" => %{
            "protocolVersion" => "2025-06-18",
            "capabilities" => %{},
            "clientInfo" => %{"name" => "test", "version" => "1"}
          }
        },
        raw_key
      )

    assert init.status == 200
    assert Plug.Conn.get_resp_header(init, "mcp-session-id") != []

    init_body = rpc_body(init)
    assert init_body["result"]["serverInfo"]["name"] == "anticeil"
    assert init_body["result"]["protocolVersion"] == "2025-06-18"

    notification =
      mcp(%{"jsonrpc" => "2.0", "method" => "notifications/initialized"}, raw_key)

    assert notification.status == 202

    listed = mcp(%{"jsonrpc" => "2.0", "id" => 2, "method" => "tools/list"}, raw_key)
    assert listed.status == 200
    tools = rpc_body(listed)["result"]["tools"]
    assert Enum.any?(tools, &(&1["name"] == "anticeil_list_colonies"))
    assert Enum.any?(tools, &(&1["name"] == "anticeil_list_friends"))
    assert Enum.any?(tools, &(&1["name"] == "anticeil_search_memories"))
    assert Enum.any?(tools, &(&1["name"] == "anticeil_gmail_search"))
    assert Enum.all?(tools, &(&1["annotations"]["readOnlyHint"] == true))

    called =
      mcp(
        %{
          "jsonrpc" => "2.0",
          "id" => 3,
          "method" => "tools/call",
          "params" => %{"name" => "anticeil_get_me", "arguments" => %{}}
        },
        raw_key
      )

    result = rpc_body(called)["result"]
    assert result["isError"] == false
    assert is_binary(result["structuredContent"]["id"])
    assert result["structuredContent"]["id"] != ""
  end

  test "searches memories through the MCP tool" do
    session = sign_up("mcp-endpoint-memory@example.com")
    raw_key = create_api_key(session["token"])

    created =
      request(
        :post,
        "/v1/users/me/atlas-memories",
        %{"content" => "Suka kopi tanpa gula"},
        session["token"]
      )

    assert created.status == 201

    called =
      mcp(
        %{
          "jsonrpc" => "2.0",
          "id" => 1,
          "method" => "tools/call",
          "params" => %{
            "name" => "anticeil_search_memories",
            "arguments" => %{"query" => "kopi"}
          }
        },
        raw_key
      )

    result = rpc_body(called)["result"]
    assert result["isError"] == false
    assert [memory] = result["structuredContent"]["memories"]
    assert memory["content"] =~ "kopi"
  end

  test "lists friends through the MCP tool" do
    session = sign_up("mcp-endpoint-friends@example.com")
    raw_key = create_api_key(session["token"])

    called =
      mcp(
        %{
          "jsonrpc" => "2.0",
          "id" => 1,
          "method" => "tools/call",
          "params" => %{"name" => "anticeil_list_friends", "arguments" => %{}}
        },
        raw_key
      )

    result = rpc_body(called)["result"]
    assert result["isError"] == false
    assert is_list(result["structuredContent"]["friends"])
  end

  test "kanban tool rejects a channel without access" do
    session = sign_up("mcp-endpoint-kanban@example.com")
    raw_key = create_api_key(session["token"])

    called =
      mcp(
        %{
          "jsonrpc" => "2.0",
          "id" => 1,
          "method" => "tools/call",
          "params" => %{
            "name" => "anticeil_list_kanban",
            "arguments" => %{"channelId" => "ch_tidak_ada"}
          }
        },
        raw_key
      )

    assert rpc_body(called)["result"]["isError"] == true
  end

  test "searches messages through the MCP tool" do
    session = sign_up("mcp-endpoint-search@example.com")
    raw_key = create_api_key(session["token"])

    empty = call_tool("anticeil_search_messages", %{"query" => "zzz-tidak-ada-123"}, raw_key)
    assert empty["isError"] == false
    assert empty["structuredContent"]["messages"] == []

    denied =
      call_tool(
        "anticeil_search_messages",
        %{"query" => "x", "channelId" => "ch_tidak_ada"},
        raw_key
      )

    assert denied["isError"] == true

    missing = call_tool("anticeil_search_messages", %{}, raw_key)
    assert missing["isError"] == true
  end

  test "connector tools report a missing connection" do
    session = sign_up("mcp-endpoint-gmail@example.com")
    raw_key = create_api_key(session["token"])

    result = call_tool("anticeil_gmail_search", %{"query" => "test"}, raw_key)
    assert result["isError"] == true
  end

  test "write tools require the write scope" do
    session = sign_up("mcp-endpoint-write@example.com")
    read_key = create_api_key(session["token"])
    write_key = create_api_key(session["token"], %{"scopes" => ["chat:read", "chat:write"]})

    refute "anticeil_send_message" in list_tool_names(read_key)
    assert "anticeil_send_message" in list_tool_names(write_key)

    denied =
      call_tool(
        "anticeil_send_message",
        %{"channelId" => "ch_tidak_ada", "content" => "hai"},
        write_key
      )

    assert denied["isError"] == true

    blocked =
      call_tool(
        "anticeil_send_message",
        %{"channelId" => "ch_tidak_ada", "content" => "hai"},
        read_key
      )

    assert blocked["isError"] == true
  end

  test "github tools report a missing connection" do
    session = sign_up("mcp-endpoint-github@example.com")
    raw_key = create_api_key(session["token"])

    result = call_tool("anticeil_github_read", %{"action" => "list_repos"}, raw_key)
    assert result["isError"] == true
  end

  test "searches meeting notes through the MCP tool" do
    session = sign_up("mcp-endpoint-notes@example.com")
    raw_key = create_api_key(session["token"], %{"scopes" => ["notes:read", "notes:write"]})

    created =
      request(
        :post,
        "/v1/users/me/meeting-notes",
        %{
          "id" => "note_test_1",
          "title" => "Rapat anggaran",
          "notes" => %{"summary" => "Kesepakatan anggaran kopi", "topics" => ["anggaran"]},
          "segments" => [%{"id" => "s1", "text" => "kita bahas kopi", "offsetMs" => 1000}]
        },
        session["token"]
      )

    assert created.status == 200

    hits = call_tool("anticeil_notes_search", %{"query" => "anggaran"}, raw_key)
    assert hits["isError"] == false
    assert [hit] = hits["structuredContent"]["notes"]
    assert hit["id"] == "note_test_1"

    detail =
      call_tool(
        "anticeil_notes_get",
        %{"meetingId" => "note_test_1", "includeTranscript" => true},
        raw_key
      )

    assert detail["isError"] == false
    assert detail["structuredContent"]["summary"] == "Kesepakatan anggaran kopi"
    assert [%{"text" => "kita bahas kopi"}] = detail["structuredContent"]["transcript"]

    created_note =
      call_tool(
        "anticeil_notes_create",
        %{
          "title" => "Catatan dari MCP",
          "summary" => "dibuat lewat tool",
          "blocks" => [%{"type" => "heading", "text" => "Agenda rapat"}]
        },
        raw_key
      )

    assert created_note["isError"] == false
    assert is_binary(created_note["structuredContent"]["id"])

    found = call_tool("anticeil_notes_search", %{"query" => "Agenda rapat"}, raw_key)
    assert Enum.any?(found["structuredContent"]["notes"], &(&1["title"] == "Catatan dari MCP"))
  end

  test "DM tools require the dm scope" do
    session = sign_up("mcp-endpoint-dm@example.com")
    base_key = create_api_key(session["token"], %{"scopes" => ["chat:read"]})
    dm_key = create_api_key(session["token"], %{"scopes" => ["chat:read", "dm:read"]})

    blocked = call_tool("anticeil_get_messages", %{"channelId" => "dm-x-y"}, base_key)
    assert blocked["isError"] == true
    assert hd(blocked["content"])["text"] =~ "dm:read"

    allowed = call_tool("anticeil_get_messages", %{"channelId" => "dm-x-y"}, dm_key)
    assert allowed["isError"] == true
    refute hd(allowed["content"])["text"] =~ "dm:read"
  end

  test "unknown tool returns an MCP tool error" do
    session = sign_up("mcp-endpoint-unknown@example.com")
    raw_key = create_api_key(session["token"])

    response =
      mcp(
        %{
          "jsonrpc" => "2.0",
          "id" => 1,
          "method" => "tools/call",
          "params" => %{"name" => "anticeil_delete_everything", "arguments" => %{}}
        },
        raw_key
      )

    assert rpc_body(response)["result"]["isError"] == true
  end

  test "requires authentication" do
    response = request(:post, "/mcp", %{"jsonrpc" => "2.0", "id" => 1, "method" => "ping"})
    assert response.status == 401
  end

  test "rejects GET on the MCP endpoint" do
    assert request(:get, "/mcp").status == 405
  end

  test "filters tools by API key scope and enforces it on call" do
    session = sign_up("mcp-endpoint-scope@example.com")
    raw_key = create_api_key(session["token"], %{"scopes" => ["chat:read"]})

    listed = mcp(%{"jsonrpc" => "2.0", "id" => 2, "method" => "tools/list"}, raw_key)
    names = listed |> rpc_body() |> get_in(["result", "tools"]) |> Enum.map(& &1["name"])
    assert "anticeil_get_messages" in names
    refute "anticeil_list_colonies" in names

    called =
      mcp(
        %{
          "jsonrpc" => "2.0",
          "id" => 3,
          "method" => "tools/call",
          "params" => %{"name" => "anticeil_list_colonies", "arguments" => %{}}
        },
        raw_key
      )

    assert rpc_body(called)["result"]["isError"] == true
  end

  defp create_api_key(token, extra \\ %{}) do
    response =
      request(:post, "/v1/users/me/api-keys", Map.merge(%{"name" => "MCP test"}, extra), token)

    assert response.status == 200
    json_body(response)["key"]["key"]
  end

  defp mcp(payload, token), do: request(:post, "/mcp", payload, token)

  defp call_tool(name, args, token) do
    response =
      mcp(
        %{
          "jsonrpc" => "2.0",
          "id" => 99,
          "method" => "tools/call",
          "params" => %{"name" => name, "arguments" => args}
        },
        token
      )

    rpc_body(response)["result"]
  end

  defp list_tool_names(token) do
    response = mcp(%{"jsonrpc" => "2.0", "id" => 7, "method" => "tools/list"}, token)

    response
    |> rpc_body()
    |> get_in(["result", "tools"])
    |> Enum.map(& &1["name"])
  end

  defp rpc_body(conn) do
    if String.starts_with?(conn.resp_body, "event:") do
      conn.resp_body
      |> String.split(~r/\r?\n/)
      |> Enum.filter(&String.starts_with?(&1, "data:"))
      |> Enum.map(fn line ->
        line |> String.replace_prefix("data:", "") |> String.trim() |> Jason.decode!()
      end)
      |> List.first()
    else
      json_body(conn)
    end
  end
end
