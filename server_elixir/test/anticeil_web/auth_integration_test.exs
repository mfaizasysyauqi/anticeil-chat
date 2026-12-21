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
      ~s|TRUNCATE "user_identity", "user", "platform", "project", anticeil_key_value, anticeil_username_holds, "auth_action_token" CASCADE|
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

  test "sign-up enforces the password policy" do
    weak =
      request(:post, "/v1/authn/sign-up", %{
        "email" => "weak@example.com",
        "password" => "12345678"
      })

    assert weak.status == 400
    assert Jason.decode!(weak.resp_body)["message"] =~ "terlalu lemah"

    strong =
      request(:post, "/v1/authn/sign-up", %{
        "email" => "strong@example.com",
        "password" => "Secret12345!"
      })

    assert strong.status == 200
    assert Jason.decode!(strong.resp_body)["token"]
  end

  test "sign-up requires a Turnstile token when configured" do
    Application.put_env(:anticeil_chat_api, :turnstile_verify, fn token ->
      if token == "valid-token", do: :ok, else: {:error, :invalid}
    end)

    on_exit(fn -> Application.delete_env(:anticeil_chat_api, :turnstile_verify) end)

    blocked =
      request(:post, "/v1/authn/sign-up", %{
        "email" => "captcha@example.com",
        "password" => "secret123"
      })

    assert blocked.status == 403
    assert Jason.decode!(blocked.resp_body)["code"] == "CAPTCHA_REQUIRED"

    allowed =
      request(:post, "/v1/authn/sign-up", %{
        "email" => "captcha@example.com",
        "password" => "secret123",
        "turnstileToken" => "valid-token"
      })

    assert allowed.status == 200
    assert Jason.decode!(allowed.resp_body)["token"]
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
    System.put_env("MICROSOFT_CLIENT_ID", "test-ms-client")
    System.put_env("OKTA_DOMAIN", "example.okta.com")
    System.put_env("OKTA_CLIENT_ID", "test-okta-client")

    on_exit(fn ->
      System.delete_env("GOOGLE_CLIENT_ID")
      System.delete_env("MICROSOFT_CLIENT_ID")
      System.delete_env("OKTA_DOMAIN")
      System.delete_env("OKTA_CLIENT_ID")
      System.delete_env("GITHUB_CLIENT_ID")
    end)

    google = request(:get, "/v1/authn/federated/login?providerName=google")
    assert google.status == 200
    assert Jason.decode!(google.resp_body)["loginUrl"] =~ "accounts.google.com"

    microsoft = request(:get, "/v1/authn/federated/login?providerName=microsoft")
    assert microsoft.status == 200
    assert Jason.decode!(microsoft.resp_body)["loginUrl"] =~ "login.microsoftonline.com"

    okta = request(:get, "/v1/authn/federated/login?providerName=okta")
    assert okta.status == 200
    assert Jason.decode!(okta.resp_body)["loginUrl"] =~ "example.okta.com"

    System.put_env("GITHUB_CLIENT_ID", "test-github-client")

    github = request(:get, "/v1/authn/federated/login?providerName=github")
    assert github.status == 200
    assert Jason.decode!(github.resp_body)["loginUrl"] =~ "github.com/login/oauth/authorize"

    invalid = request(:get, "/v1/authn/federated/login?redirectUri=https://evil.example.com/cb")
    assert invalid.status == 400
  end

  test "federated login rejects unconfigured providers" do
    System.delete_env("MICROSOFT_CLIENT_ID")
    System.delete_env("OKTA_DOMAIN")
    System.delete_env("OKTA_CLIENT_ID")

    microsoft = request(:get, "/v1/authn/federated/login?providerName=microsoft")
    assert microsoft.status == 400
    assert Jason.decode!(microsoft.resp_body)["message"] == "Microsoft OAuth not configured"

    okta = request(:get, "/v1/authn/federated/login?providerName=okta")
    assert okta.status == 400
    assert Jason.decode!(okta.resp_body)["message"] == "Okta OAuth not configured"
  end

  test "sign-up requires email verification when mailer is configured" do
    install_test_mailer()

    sign_up =
      request(:post, "/v1/authn/sign-up", %{
        "email" => "verify@example.com",
        "password" => "secret123",
        "firstName" => "Vera"
      })

    assert sign_up.status == 200
    body = Jason.decode!(sign_up.resp_body)
    assert body["requiresEmailVerification"] == true
    assert body["token"] == nil

    token = receive_token("verify_email")

    blocked =
      request(:post, "/v1/authn/sign-in", %{
        "email" => "verify@example.com",
        "password" => "secret123"
      })

    assert blocked.status == 403
    assert Jason.decode!(blocked.resp_body)["code"] == "EMAIL_NOT_VERIFIED"

    verified = request(:post, "/v1/authn/verify-email", %{"token" => token})
    assert verified.status == 200
    assert Jason.decode!(verified.resp_body)["success"] == true

    ok =
      request(:post, "/v1/authn/sign-in", %{
        "email" => "verify@example.com",
        "password" => "secret123"
      })

    assert ok.status == 200
    assert Jason.decode!(ok.resp_body)["token"]

    reused = request(:post, "/v1/authn/verify-email", %{"token" => token})
    assert reused.status == 400
  end

  test "forgot-password sends a reset link and reset-password rotates the password" do
    sign_up =
      request(:post, "/v1/authn/sign-up", %{
        "email" => "reset@example.com",
        "password" => "secret123"
      })

    assert sign_up.status == 200
    assert Jason.decode!(sign_up.resp_body)["token"]

    install_test_mailer()

    forgot = request(:post, "/v1/authn/forgot-password", %{"email" => "reset@example.com"})
    assert forgot.status == 200
    assert Jason.decode!(forgot.resp_body)["success"] == true

    token = receive_token("reset_password")

    weak =
      request(:post, "/v1/authn/reset-password", %{
        "token" => token,
        "password" => "12345678"
      })

    assert weak.status == 400

    reset =
      request(:post, "/v1/authn/reset-password", %{
        "token" => token,
        "password" => "brand-new-pass"
      })

    assert reset.status == 200

    old_password =
      request(:post, "/v1/authn/sign-in", %{
        "email" => "reset@example.com",
        "password" => "secret123"
      })

    assert old_password.status == 401

    new_password =
      request(:post, "/v1/authn/sign-in", %{
        "email" => "reset@example.com",
        "password" => "brand-new-pass"
      })

    assert new_password.status == 200
    assert Jason.decode!(new_password.resp_body)["token"]

    reused =
      request(:post, "/v1/authn/reset-password", %{
        "token" => token,
        "password" => "another-pass"
      })

    assert reused.status == 400
  end

  test "forgot-password stays generic for unknown emails and never sends mail" do
    install_test_mailer()

    response = request(:post, "/v1/authn/forgot-password", %{"email" => "ghost@example.com"})
    assert response.status == 200
    assert Jason.decode!(response.resp_body)["success"] == true

    refute_received {:auth_mail, _, _}
  end

  defp install_test_mailer do
    test_pid = self()

    Application.put_env(:anticeil_chat_api, :auth_mailer, fn to, subject, html ->
      send(test_pid, {:auth_mail, to, subject, html})
    end)

    on_exit(fn -> Application.delete_env(:anticeil_chat_api, :auth_mailer) end)
  end

  defp receive_token(param_name) do
    assert_receive {:auth_mail, _to, _subject, html}, 1_000
    [_, token] = Regex.run(~r/#{param_name}=([A-Za-z0-9_\-]+)/, html)
    token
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
