defmodule AnticeilWeb.AuthIntegrationTest do
  use ExUnit.Case, async: false

  import Plug.Test
  import Plug.Conn, only: [put_req_header: 3]

  alias Anticeil.Features.Auth.Service
  alias Anticeil.Repo

  @endpoint AnticeilWeb.Endpoint

  @moduletag :db

  setup do
    Service.ensure_core_auth_tables()

    Repo.query!(
      ~s|CREATE TABLE IF NOT EXISTS anticeil_key_value (key TEXT PRIMARY KEY, value TEXT, updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW())|
    )

    Repo.query!(
      ~s|TRUNCATE "user_identity", "user", "platform", "project", anticeil_key_value, anticeil_username_holds CASCADE|
    )

    if :ets.whereis(:anticeil_kv_memory) != :undefined,
      do: :ets.delete_all_objects(:anticeil_kv_memory)

    if :ets.whereis(:anticeil_kv_pending) != :undefined,
      do: :ets.delete_all_objects(:anticeil_kv_pending)

    :ok
  end

  test "sign-up provisions identity, user, platform, project and a token" do
    response =
      request(:post, "/v1/authn/sign-up", %{
        "email" => "alice@example.com",
        "password" => "secret123",
        "firstName" => "Alice",
        "lastName" => "Doe"
      })

    assert response.status == 200
    body = Jason.decode!(response.resp_body)

    assert body["email"] == "alice@example.com"
    assert body["firstName"] == "Alice"
    assert is_binary(body["token"])
    assert is_binary(body["platformId"])
    assert is_binary(body["projectId"])

    assert [[1]] = Repo.query!(~s|SELECT COUNT(*) FROM "user_identity"|).rows
    assert [[1]] = Repo.query!(~s|SELECT COUNT(*) FROM "user"|).rows
    assert [[1]] = Repo.query!(~s|SELECT COUNT(*) FROM "platform"|).rows
  end

  test "sign-in accepts the right password and rejects the wrong one" do
    sign_up =
      request(:post, "/v1/authn/sign-up", %{
        "email" => "bob@example.com",
        "password" => "secret123"
      })

    assert sign_up.status == 200

    ok =
      request(:post, "/api/v1/authn/sign-in", %{
        "email" => "bob@example.com",
        "password" => "secret123"
      })

    assert ok.status == 200
    assert Jason.decode!(ok.resp_body)["token"]

    bad =
      request(:post, "/v1/authentication/sign-in", %{
        "email" => "bob@example.com",
        "password" => "nope"
      })

    assert bad.status == 401
    assert Jason.decode!(bad.resp_body)["message"] == "Email atau password salah"
  end

  test "sign-up rejects duplicates and short passwords" do
    assert request(:post, "/v1/authn/sign-up", %{
             "email" => "dup@example.com",
             "password" => "secret123"
           }).status == 200

    duplicate =
      request(:post, "/v1/authn/sign-up", %{
        "email" => "dup@example.com",
        "password" => "secret123"
      })

    assert duplicate.status == 409

    short =
      request(:post, "/v1/authn/sign-up", %{"email" => "short@example.com", "password" => "123"})

    assert short.status == 400
  end

  test "QR ticket flow: create, poll, authorize, claim" do
    sign_up =
      request(:post, "/v1/authn/sign-up", %{
        "email" => "qr@example.com",
        "password" => "secret123"
      })

    token = Jason.decode!(sign_up.resp_body)["token"]

    ticket = request(:post, "/v1/authn/qr/ticket")
    assert ticket.status == 200
    %{"ticketId" => ticket_id, "pollSecret" => poll_secret} = Jason.decode!(ticket.resp_body)

    pending = request(:get, "/v1/authn/qr/ticket/#{ticket_id}?pollSecret=#{poll_secret}")
    assert pending.status == 200
    assert Jason.decode!(pending.resp_body)["status"] == "pending"

    forbidden = request(:get, "/v1/authn/qr/ticket/#{ticket_id}?pollSecret=wrong")
    assert forbidden.status == 403

    authorized = request(:post, "/v1/authn/qr/authorize", %{"ticketId" => ticket_id}, token)
    assert authorized.status == 200
    assert Jason.decode!(authorized.resp_body)["success"] == true

    claim = request(:get, "/v1/authn/qr/ticket/#{ticket_id}?pollSecret=#{poll_secret}")
    assert claim.status == 200
    claim_body = Jason.decode!(claim.resp_body)
    assert claim_body["status"] == "authorized"
    assert is_binary(claim_body["token"])
    assert claim_body["user"]["email"] == "qr@example.com"

    single_use = request(:get, "/v1/authn/qr/ticket/#{ticket_id}?pollSecret=#{poll_secret}")
    assert single_use.status == 404
  end

  test "federated login builds provider URLs" do
    System.put_env("GOOGLE_CLIENT_ID", "test-google-client")
    on_exit(fn -> System.delete_env("GOOGLE_CLIENT_ID") end)

    google = request(:get, "/v1/authn/federated/login?providerName=google")
    assert google.status == 200
    assert Jason.decode!(google.resp_body)["loginUrl"] =~ "accounts.google.com"

    System.put_env("GITHUB_CLIENT_ID", "test-github-client")
    on_exit(fn -> System.delete_env("GITHUB_CLIENT_ID") end)

    github = request(:get, "/v1/authn/federated/login?providerName=github")
    assert github.status == 200
    assert Jason.decode!(github.resp_body)["loginUrl"] =~ "github.com/login/oauth/authorize"

    invalid = request(:get, "/v1/authn/federated/login?redirectUri=https://evil.example.com/cb")
    assert invalid.status == 400
  end

  defp request(method, path, body \\ nil, token \\ nil) do
    payload = if is_nil(body), do: "", else: Jason.encode!(body)

    conn =
      conn(method, path, payload)
      |> put_req_header("content-type", "application/json")

    conn = if token, do: put_req_header(conn, "authorization", "Bearer " <> token), else: conn

    @endpoint.call(conn, [])
  end
end
