defmodule AnticeilWeb.AppVersionTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  test "returns the published app versions" do
    response = request(:get, "/v1/app/versions")
    assert response.status == 200

    body = json_body(response)
    assert is_binary(body["mobile"]["version"])
    assert is_binary(body["mobile"]["url"])
    assert is_binary(body["desktop"]["version"])
    assert is_binary(body["desktop"]["url"])
  end
end
