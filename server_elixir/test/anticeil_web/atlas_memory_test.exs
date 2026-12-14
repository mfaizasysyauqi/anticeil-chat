defmodule AnticeilWeb.AtlasMemoryTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  test "memory crud and usage report" do
    session = sign_up("atlas-memory@example.com")
    token = session["token"]

    list = request(:get, "/v1/users/me/atlas-memories", nil, token)
    assert list.status == 200
    body = json_body(list)
    assert body["memories"] == []
    assert body["usage"]["count"] == 0
    assert body["usage"]["maxItems"] == 25
    assert body["planId"] == "free"
    assert body["canCreate"] == true

    created =
      request(
        :post,
        "/v1/users/me/atlas-memories",
        %{"content" => "Suka kopi tanpa gula"},
        token
      )

    assert created.status == 201
    created_body = json_body(created)
    memory = created_body["memory"]
    assert memory["content"] == "Suka kopi tanpa gula"
    assert memory["source"] == "manual"
    assert created_body["usage"]["count"] == 1

    updated =
      request(
        :post,
        "/v1/users/me/atlas-memories/#{memory["id"]}",
        %{"pinned" => true, "content" => "Suka kopi hitam"},
        token
      )

    assert updated.status == 200
    updated_memory = json_body(updated)["memory"]
    assert updated_memory["pinned"] == true
    assert updated_memory["content"] == "Suka kopi hitam"

    deleted = request(:delete, "/v1/users/me/atlas-memories/#{memory["id"]}", nil, token)
    assert deleted.status == 200
    assert json_body(deleted)["memories"] == []
  end

  test "memory rejects empty content" do
    session = sign_up("atlas-memory-invalid@example.com")

    response =
      request(:post, "/v1/users/me/atlas-memories", %{"content" => "   "}, session["token"])

    assert response.status == 400
    assert json_body(response)["error"] == "INVALID_MEMORY"
  end

  test "memory requires authentication" do
    response = request(:get, "/v1/users/me/atlas-memories")
    assert response.status == 401
  end
end
