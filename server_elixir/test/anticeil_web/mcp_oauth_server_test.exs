defmodule AnticeilWeb.McpOAuthServerTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  test "metadata endpoints describe the authorization server" do
    resource = request(:get, "/.well-known/oauth-protected-resource")
    assert resource.status == 200
    assert json_body(resource)["authorization_servers"] == ["https://www.example.com"]

    server = request(:get, "/.well-known/oauth-authorization-server")
    assert server.status == 200
    body = json_body(server)
    assert body["issuer"] == "https://www.example.com"
    assert "S256" in body["code_challenge_methods_supported"]
    assert body["registration_endpoint"] == "https://www.example.com/api/v1/mcp/oauth/register"
  end

  test "authorization code flow with PKCE, refresh and revoke" do
    session = sign_up("mcp-oauth@example.com")
    token = session["token"]
    redirect_uri = "http://localhost:9999/callback"

    registered =
      request(:post, "/api/v1/mcp/oauth/register", %{
        "client_name" => "Test Client",
        "redirect_uris" => [redirect_uri]
      })

    assert registered.status == 201
    client_id = json_body(registered)["client_id"]

    verifier = :crypto.strong_rand_bytes(32) |> Base.url_encode64(padding: false)
    challenge = :crypto.hash(:sha256, verifier) |> Base.url_encode64(padding: false)

    authorize_query =
      URI.encode_query(%{
        "client_id" => client_id,
        "redirect_uri" => redirect_uri,
        "response_type" => "code",
        "code_challenge" => challenge,
        "code_challenge_method" => "S256",
        "state" => "xyz",
        "scope" => "chat:read"
      })

    authorize =
      request(:get, "/api/v1/mcp/oauth/authorize?#{authorize_query}", nil, token)

    assert authorize.status == 302
    location = Plug.Conn.get_resp_header(authorize, "location") |> List.first()
    assert String.starts_with?(location, redirect_uri <> "?")
    query = URI.parse(location).query |> URI.decode_query()
    assert query["state"] == "xyz"
    code = query["code"]

    exchange =
      request(:post, "/api/v1/mcp/oauth/token", %{
        "grant_type" => "authorization_code",
        "code" => code,
        "client_id" => client_id,
        "redirect_uri" => redirect_uri,
        "code_verifier" => verifier
      })

    assert exchange.status == 200
    tokens = json_body(exchange)
    assert tokens["token_type"] == "Bearer"
    access = tokens["access_token"]

    listed =
      request(
        :post,
        "/mcp",
        %{"jsonrpc" => "2.0", "id" => 1, "method" => "tools/list"},
        access
      )

    assert listed.status == 200

    reused =
      request(:post, "/api/v1/mcp/oauth/token", %{
        "grant_type" => "authorization_code",
        "code" => code,
        "client_id" => client_id,
        "redirect_uri" => redirect_uri,
        "code_verifier" => verifier
      })

    assert reused.status == 400

    refreshed =
      request(:post, "/api/v1/mcp/oauth/token", %{
        "grant_type" => "refresh_token",
        "refresh_token" => tokens["refresh_token"]
      })

    assert refreshed.status == 200
    new_tokens = json_body(refreshed)
    assert new_tokens["access_token"] != access

    assert request(:post, "/api/v1/mcp/oauth/revoke", %{
             "token" => new_tokens["refresh_token"]
           }).status == 200

    after_revoke =
      request(:post, "/api/v1/mcp/oauth/token", %{
        "grant_type" => "refresh_token",
        "refresh_token" => new_tokens["refresh_token"]
      })

    assert after_revoke.status == 400
  end

  test "consent page offers scope checkboxes and narrows the granted scope" do
    session = sign_up("mcp-oauth-consent@example.com")
    redirect_uri = "http://localhost:9999/callback"

    created_key =
      request(:post, "/v1/users/me/api-keys", %{"name" => "Consent"}, session["token"])

    raw_key = json_body(created_key)["key"]["key"]

    registered =
      request(:post, "/api/v1/mcp/oauth/register", %{
        "client_name" => "Consent Client",
        "redirect_uris" => [redirect_uri]
      })

    client_id = json_body(registered)["client_id"]
    verifier = :crypto.strong_rand_bytes(32) |> Base.url_encode64(padding: false)
    challenge = :crypto.hash(:sha256, verifier) |> Base.url_encode64(padding: false)

    params = %{
      "client_id" => client_id,
      "redirect_uri" => redirect_uri,
      "response_type" => "code",
      "code_challenge" => challenge,
      "code_challenge_method" => "S256",
      "scope" => "chat:read colonies:read"
    }

    page = request(:get, "/api/v1/mcp/oauth/authorize?#{URI.encode_query(params)}")
    assert page.status == 200
    assert page.resp_body =~ ~s|name="approved_scope[]"|
    assert page.resp_body =~ ~s|value="chat:read" checked|
    assert page.resp_body =~ ~s|value="colonies:read" checked|

    posted =
      request(
        :post,
        "/api/v1/mcp/oauth/authorize",
        Map.merge(params, %{"api_key" => raw_key, "approved_scope" => ["chat:read"]})
      )

    assert posted.status == 302

    code =
      posted
      |> Plug.Conn.get_resp_header("location")
      |> List.first()
      |> URI.parse()
      |> Map.get(:query)
      |> URI.decode_query()
      |> Map.get("code")

    exchange =
      request(:post, "/api/v1/mcp/oauth/token", %{
        "grant_type" => "authorization_code",
        "code" => code,
        "client_id" => client_id,
        "redirect_uri" => redirect_uri,
        "code_verifier" => verifier
      })

    assert exchange.status == 200
    assert json_body(exchange)["scope"] == "chat:read"
  end

  test "consent rejects when every scope is unchecked" do
    session = sign_up("mcp-oauth-unchecked@example.com")
    redirect_uri = "http://localhost:9999/callback"

    created_key =
      request(:post, "/v1/users/me/api-keys", %{"name" => "Consent"}, session["token"])

    raw_key = json_body(created_key)["key"]["key"]

    registered =
      request(:post, "/api/v1/mcp/oauth/register", %{
        "client_name" => "Consent Client",
        "redirect_uris" => [redirect_uri]
      })

    client_id = json_body(registered)["client_id"]
    challenge = :crypto.hash(:sha256, "verifier") |> Base.url_encode64(padding: false)

    response =
      request(:post, "/api/v1/mcp/oauth/authorize", %{
        "client_id" => client_id,
        "redirect_uri" => redirect_uri,
        "response_type" => "code",
        "code_challenge" => challenge,
        "code_challenge_method" => "S256",
        "scope" => "chat:read",
        "api_key" => raw_key
      })

    assert response.status == 200
    assert response.resp_body =~ "Pilih minimal satu izin."
  end

  test "authorizes a CIMD client by fetching its client metadata" do
    Application.put_env(:anticeil_chat_api, :mcp_allow_private_hosts, true)
    Application.put_env(:anticeil_chat_api, :mcp_http_options, plug: {Req.Test, __MODULE__})

    on_exit(fn ->
      Application.delete_env(:anticeil_chat_api, :mcp_allow_private_hosts)
      Application.delete_env(:anticeil_chat_api, :mcp_http_options)
    end)

    client_id = "https://localhost:8443/client.json"
    redirect_uri = "http://localhost:9999/callback"

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.request_path == "/client.json"

      Req.Test.json(conn, %{
        "client_id" => client_id,
        "client_name" => "CIMD Client",
        "redirect_uris" => [redirect_uri]
      })
    end)

    session = sign_up("mcp-oauth-cimd@example.com")
    verifier = :crypto.strong_rand_bytes(32) |> Base.url_encode64(padding: false)
    challenge = :crypto.hash(:sha256, verifier) |> Base.url_encode64(padding: false)

    query =
      URI.encode_query(%{
        "client_id" => client_id,
        "redirect_uri" => redirect_uri,
        "response_type" => "code",
        "code_challenge" => challenge,
        "code_challenge_method" => "S256",
        "scope" => "chat:read"
      })

    authorize = request(:get, "/api/v1/mcp/oauth/authorize?#{query}", nil, session["token"])

    assert authorize.status == 302
    location = Plug.Conn.get_resp_header(authorize, "location") |> List.first()
    assert String.starts_with?(location, redirect_uri <> "?")
  end

  test "rejects a wrong PKCE verifier" do
    session = sign_up("mcp-oauth-pkce@example.com")
    redirect_uri = "http://localhost:9999/callback"

    registered =
      request(:post, "/api/v1/mcp/oauth/register", %{
        "client_name" => "PKCE Client",
        "redirect_uris" => [redirect_uri]
      })

    client_id = json_body(registered)["client_id"]
    verifier = :crypto.strong_rand_bytes(32) |> Base.url_encode64(padding: false)
    challenge = :crypto.hash(:sha256, verifier) |> Base.url_encode64(padding: false)

    authorize_query =
      URI.encode_query(%{
        "client_id" => client_id,
        "redirect_uri" => redirect_uri,
        "response_type" => "code",
        "code_challenge" => challenge,
        "code_challenge_method" => "S256",
        "scope" => "chat:read"
      })

    authorize =
      request(:get, "/api/v1/mcp/oauth/authorize?#{authorize_query}", nil, session["token"])

    code =
      authorize
      |> Plug.Conn.get_resp_header("location")
      |> List.first()
      |> URI.parse()
      |> Map.get(:query)
      |> URI.decode_query()
      |> Map.get("code")

    exchange =
      request(:post, "/api/v1/mcp/oauth/token", %{
        "grant_type" => "authorization_code",
        "code" => code,
        "client_id" => client_id,
        "redirect_uri" => redirect_uri,
        "code_verifier" => "verifier-yang-salah"
      })

    assert exchange.status == 400
  end
end
