defmodule AnticeilWeb.ApiKeysTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Auth.Data.ApiKeys

  setup do
    ApiKeys.ensure_table()
    Anticeil.Repo.query!("DELETE FROM anticeil_api_keys")
    :ok
  end

  test "creates, lists, authenticates and revokes an API key" do
    session = sign_up("api-key@example.com")
    token = session["token"]

    created = request(:post, "/v1/users/me/api-keys", %{"name" => "CI key"}, token)
    assert created.status == 200
    key_body = json_body(created)["key"]
    raw_key = key_body["key"]
    assert String.starts_with?(raw_key, "atc_")
    assert key_body["name"] == "CI key"

    listed = request(:get, "/v1/users/me/api-keys", nil, token)
    assert listed.status == 200
    assert [entry] = json_body(listed)["keys"]
    assert entry["id"] == key_body["id"]
    refute Map.has_key?(entry, "key")
    assert entry["keyPrefix"] == String.slice(raw_key, 0, 12)

    bootstrap = request(:get, "/v1/users/me/bootstrap", nil, raw_key)
    assert bootstrap.status == 200

    revoked = request(:delete, "/v1/users/me/api-keys/#{key_body["id"]}", nil, token)
    assert revoked.status == 200

    after_revoke = request(:get, "/v1/users/me/bootstrap", nil, raw_key)
    assert after_revoke.status == 401
  end

  test "rejects an unknown api key" do
    response = request(:get, "/v1/users/me/bootstrap", nil, "atc_tidak_ada")
    assert response.status == 401
  end

  test "requires a name" do
    session = sign_up("api-key-name@example.com")

    response = request(:post, "/v1/users/me/api-keys", %{"name" => "  "}, session["token"])
    assert response.status == 400
  end

  test "stores scopes and rejects unknown ones" do
    session = sign_up("api-key-scopes@example.com")
    token = session["token"]

    created =
      request(
        :post,
        "/v1/users/me/api-keys",
        %{"name" => "Scoped", "scopes" => ["chat:read"]},
        token
      )

    assert created.status == 200
    assert json_body(created)["key"]["scopes"] == ["chat:read"]

    listed = request(:get, "/v1/users/me/api-keys", nil, token)
    assert [entry] = json_body(listed)["keys"]
    assert entry["scopes"] == ["chat:read"]

    rejected =
      request(
        :post,
        "/v1/users/me/api-keys",
        %{"name" => "Bad", "scopes" => ["root:everything"]},
        token
      )

    assert rejected.status == 400
  end

  test "a read-only key is blocked from write requests" do
    session = sign_up("api-key-readonly@example.com")
    token = session["token"]

    created =
      request(
        :post,
        "/v1/users/me/api-keys",
        %{"name" => "Read only", "scopes" => ["chat:read"]},
        token
      )

    raw_key = json_body(created)["key"]["key"]

    assert request(:get, "/v1/users/me/bootstrap", nil, raw_key).status == 200
    assert request(:put, "/v1/users/me/atlas-workspace", %{}, raw_key).status == 403
  end
end
