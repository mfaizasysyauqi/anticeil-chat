defmodule AnticeilChatApiWeb.OverlayIntegrationTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  test "lists and creates overlay reports" do
    session = sign_up("overlay@example.com")

    empty = request(:get, "/v1/users/me/overlay/reports", nil, session["token"])
    assert empty.status == 200
    assert json_body(empty)["reports"] == []

    invalid =
      request(:post, "/v1/users/me/overlay/reports", %{"description" => "   "}, session["token"])

    assert invalid.status == 400

    created =
      request(
        :post,
        "/api/v1/users/me/overlay/reports",
        %{
          "category" => "chat",
          "title" => "Overlay freeze",
          "description" => "Overlay membeku saat membuka chat.",
          "diagnostics" => %{"fps" => 12}
        },
        session["token"]
      )

    assert created.status == 201
    created_body = json_body(created)
    assert created_body["success"] == true
    assert created_body["report"]["title"] == "Overlay freeze"
    assert created_body["report"]["diagnostics"] == %{"fps" => 12}

    listed = request(:get, "/v1/users/me/overlay/reports", nil, session["token"])
    assert [report] = json_body(listed)["reports"]
    assert report["category"] == "chat"
    assert report["status"] == "open"
  end
end
