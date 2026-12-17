defmodule AnticeilWeb.UserBootstrapTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  test "bootstrap returns user, profile, settings, family, 2fa, sessions and standing in one response" do
    user = sign_up("bootstrap-user@example.com")

    response = request(:get, "/api/v1/users/me/bootstrap", nil, user["token"])
    assert response.status == 200
    body = json_body(response)

    assert body["user"]["id"] == user["id"]
    assert is_map(body["profile"])
    assert is_map(body["settings"])
    assert is_map(body["family"])
    assert is_map(body["twoFactor"])
    assert is_list(body["sessions"])
    assert is_map(body["standing"])

    assert body["standing"]["level"] in [
             "all_good",
             "limited",
             "very_limited",
             "at_risk",
             "suspended"
           ]
  end

  test "bootstrap requires authentication" do
    response = request(:get, "/api/v1/users/me/bootstrap")
    assert response.status == 401
  end
end
