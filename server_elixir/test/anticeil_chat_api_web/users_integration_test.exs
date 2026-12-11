defmodule AnticeilChatApiWeb.UsersIntegrationTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  test "GET /me returns the hydrated profile with identity status" do
    session = sign_up("me@example.com")

    response = request(:get, "/v1/users/me", nil, session["token"])
    assert response.status == 200
    body = json_body(response)

    assert body["id"] == session["id"]
    assert body["email"] == "me@example.com"
    assert body["firstName"] == "me"
    assert body["lastName"] == "Tester"
    assert body["displayName"] == "me Tester"
    assert is_binary(body["username"])
    assert Map.has_key?(body, "isUsernameCooldownActive")
    assert Map.has_key?(body, "projectId")
  end

  test "GET /me without a token is unauthorized" do
    response = request(:get, "/v1/users/me")
    assert response.status == 401
  end

  test "GET users list hides emails of other users" do
    caller = sign_up("caller@example.com")
    other = sign_up("other@example.com")

    response = request(:get, "/v1/users", nil, caller["token"])
    assert response.status == 200
    %{"data" => data, "next" => nil, "previous" => nil} = json_body(response)

    caller_row = Enum.find(data, &(&1["id"] == caller["id"]))
    other_row = Enum.find(data, &(&1["id"] == other["id"]))

    assert caller_row["email"] == "caller@example.com"
    assert other_row != nil
    refute Map.has_key?(other_row, "email")
  end

  test "username availability and change with 14-day cooldown" do
    session = sign_up("handle@example.com")

    original_username =
      request(:get, "/v1/users/me", nil, session["token"])
      |> json_body()
      |> Map.fetch!("username")

    available =
      request(:get, "/v1/users/username-availability?username=fresh_name", nil, session["token"])

    assert json_body(available)["status"] == "available"

    invalid = request(:get, "/v1/users/username-availability?username=x", nil, session["token"])
    assert json_body(invalid)["status"] == "invalid"

    changed =
      request(:post, "/v1/users/me/username", %{"username" => "fresh_name"}, session["token"])

    assert changed.status == 200
    changed_body = json_body(changed)
    assert changed_body["success"] == true
    assert changed_body["username"] == "fresh_name"
    assert changed_body["isUsernameCooldownActive"] == true
    assert changed_body["canRevertUsername"] == true

    blocked =
      request(:post, "/v1/users/me/username", %{"username" => "another_name"}, session["token"])

    assert blocked.status == 429
    assert json_body(blocked)["error"] == "USERNAME_COOLDOWN_ACTIVE"

    reverted =
      request(
        :post,
        "/v1/users/me/username",
        %{"username" => original_username},
        session["token"]
      )

    assert reverted.status == 200
    assert json_body(reverted)["reverted"] == true
  end

  test "taken username is rejected" do
    first = sign_up("first@example.com")
    second = sign_up("second@example.com")

    first_username =
      request(:get, "/v1/users/me", nil, first["token"]) |> json_body() |> Map.fetch!("username")

    response =
      request(:post, "/v1/users/me/username", %{"username" => first_username}, second["token"])

    assert response.status == 409
    assert json_body(response)["error"] == "USERNAME_TAKEN"
  end

  test "display name change with 14-day cooldown and revert" do
    session = sign_up("name@example.com")

    original =
      request(:get, "/v1/users/me", nil, session["token"])
      |> json_body()
      |> Map.fetch!("displayName")

    changed =
      request(
        :patch,
        "/v1/users/me/display-name",
        %{"displayName" => "New Name"},
        session["token"]
      )

    assert changed.status == 200
    assert json_body(changed)["displayName"] == "New Name"

    blocked =
      request(
        :patch,
        "/v1/users/me/display-name",
        %{"displayName" => "Third Name"},
        session["token"]
      )

    assert blocked.status == 429

    reverted =
      request(:patch, "/v1/users/me/display-name", %{"displayName" => original}, session["token"])

    assert reverted.status == 200
    assert json_body(reverted)["reverted"] == true
  end

  test "password change rotates the token version" do
    session = sign_up("password@example.com")

    changed =
      request(
        :post,
        "/v1/users/me/password",
        %{"oldPassword" => "secret123", "newPassword" => "newsecret123"},
        session["token"]
      )

    assert changed.status == 200
    fresh_token = json_body(changed)["token"]
    assert is_binary(fresh_token)

    old_sign_in =
      request(:post, "/v1/authn/sign-in", %{
        "email" => "password@example.com",
        "password" => "secret123"
      })

    assert old_sign_in.status == 401

    new_sign_in =
      request(:post, "/v1/authn/sign-in", %{
        "email" => "password@example.com",
        "password" => "newsecret123"
      })

    assert new_sign_in.status == 200

    stale = request(:get, "/v1/users/me", nil, session["token"])
    assert stale.status == 401
  end

  test "email change requires the password and updates sign-in" do
    session = sign_up("old@example.com")

    wrong =
      request(
        :patch,
        "/v1/users/me/email",
        %{"email" => "new@example.com", "password" => "wrong"},
        session["token"]
      )

    assert wrong.status == 400

    changed =
      request(
        :patch,
        "/v1/users/me/email",
        %{"email" => "new@example.com", "password" => "secret123"},
        session["token"]
      )

    assert changed.status == 200
    assert json_body(changed)["email"] == "new@example.com"

    sign_in =
      request(:post, "/v1/authn/sign-in", %{
        "email" => "new@example.com",
        "password" => "secret123"
      })

    assert sign_in.status == 200
  end

  test "disable account invalidates the token" do
    session = sign_up("disable@example.com")

    response = request(:post, "/v1/users/me/disable", nil, session["token"])
    assert response.status == 200

    me = request(:get, "/v1/users/me", nil, session["token"])
    assert me.status == 401
  end
end
