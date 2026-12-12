defmodule AnticeilChatApi.Core.JwtTest do
  use ExUnit.Case, async: true

  alias AnticeilChatApi.Core.Jwt

  test "signs and verifies a principal token" do
    token = Jwt.sign(%{"id" => "user_123", "type" => "USER", "projectId" => "proj_1"})

    assert is_binary(token)
    assert length(String.split(token, ".")) == 3

    payload = Jwt.verify(token)
    assert payload["id"] == "user_123"
    assert payload["type"] == "USER"
    assert payload["projectId"] == "proj_1"
    assert payload["iss"] == "activepieces"
    assert payload["exp"] > System.system_time(:second)
  end

  test "rejects a tampered token" do
    token = Jwt.sign(%{"id" => "user_123"})
    [header, _payload, signature] = String.split(token, ".")
    tampered_payload = Base.url_encode64(Jason.encode!(%{"id" => "admin"}), padding: false)
    refute Jwt.verify("#{header}.#{tampered_payload}.#{signature}")
  end

  test "rejects expired tokens" do
    token = Jwt.sign(%{"id" => "user_123"}, -10)
    refute Jwt.verify(token)
  end

  test "rejects garbage" do
    refute Jwt.verify("not-a-token")
    refute Jwt.verify("")
    refute Jwt.verify(nil)
  end
end
