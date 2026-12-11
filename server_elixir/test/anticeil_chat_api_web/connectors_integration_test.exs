defmodule AnticeilChatApiWeb.ConnectorsIntegrationTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  setup do
    previous_id = System.get_env("GITHUB_CLIENT_ID")
    previous_secret = System.get_env("GITHUB_CLIENT_SECRET")

    System.put_env("GITHUB_CLIENT_ID", "test-client-id")
    System.put_env("GITHUB_CLIENT_SECRET", "test-client-secret")

    on_exit(fn ->
      if previous_id,
        do: System.put_env("GITHUB_CLIENT_ID", previous_id),
        else: System.delete_env("GITHUB_CLIENT_ID")

      if previous_secret,
        do: System.put_env("GITHUB_CLIENT_SECRET", previous_secret),
        else: System.delete_env("GITHUB_CLIENT_SECRET")
    end)

    :ok
  end

  test "github connector status, authorize ticket and disconnect" do
    session = sign_up("github@example.com")

    status = request(:get, "/v1/connectors/github/status", nil, session["token"])
    assert status.status == 200
    body = json_body(status)
    assert body["configured"] == true
    assert body["connected"] == false

    init =
      request(
        :post,
        "/v1/connectors/github/authorize-init",
        %{"origin" => "http://localhost:5173"},
        session["token"]
      )

    assert init.status == 200
    %{"ticket" => ticket, "authorizeUrl" => authorize_url} = json_body(init)
    assert authorize_url =~ ticket

    authorize = request(:get, "/v1/connectors/github/authorize?ticket=#{ticket}")
    assert authorize.status in [302, 303]
    [location] = Plug.Conn.get_resp_header(authorize, "location")
    assert location =~ "github.com/login/oauth/authorize"
    assert location =~ "state="

    reused = request(:get, "/v1/connectors/github/authorize?ticket=#{ticket}")
    assert reused.status == 401

    mcp =
      request(:post, "/v1/connectors/github/mcp", %{"action" => "list_repos"}, session["token"])

    assert mcp.status == 401
    assert json_body(mcp)["error"] == "GITHUB_NOT_CONNECTED"

    disconnect = request(:delete, "/v1/connectors/github", nil, session["token"])
    assert disconnect.status == 200
    assert json_body(disconnect)["success"] == true
  end

  test "connector endpoints require authentication" do
    assert request(:get, "/v1/connectors/github/status").status == 401
    assert request(:post, "/v1/connectors/github/mcp", %{}).status == 401
  end
end
