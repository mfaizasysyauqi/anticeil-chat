defmodule AnticeilWeb.MeetingNotesApiTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  test "creates, fetches and rejects stale updates" do
    session = sign_up("meeting-notes@example.com")
    token = session["token"]

    created =
      request(
        :post,
        "/v1/users/me/meeting-notes",
        %{"id" => "note_api_1", "title" => "Rapat", "notes" => %{"summary" => "awal"}},
        token
      )

    assert created.status == 200
    note = json_body(created)["note"]
    assert note["version"] == 1

    fetched = request(:get, "/v1/users/me/meeting-notes/note_api_1", nil, token)
    assert fetched.status == 200
    assert json_body(fetched)["note"]["title"] == "Rapat"

    updated =
      request(
        :post,
        "/v1/users/me/meeting-notes",
        %{"id" => "note_api_1", "title" => "Rapat 2", "version" => 1},
        token
      )

    assert updated.status == 200
    assert json_body(updated)["note"]["version"] == 2

    stale =
      request(
        :post,
        "/v1/users/me/meeting-notes",
        %{"id" => "note_api_1", "title" => "Basi", "version" => 1},
        token
      )

    assert stale.status == 409
    body = json_body(stale)
    assert body["conflict"] == true
    assert body["note"]["title"] == "Rapat 2"

    missing = request(:get, "/v1/users/me/meeting-notes/tidak_ada", nil, token)
    assert missing.status == 404
  end

  test "stores comments and shares for a note" do
    session = sign_up("meeting-notes-share@example.com")
    token = session["token"]

    request(
      :post,
      "/v1/users/me/meeting-notes",
      %{"id" => "note_share_1", "title" => "Rapat"},
      token
    )

    comment =
      request(
        :post,
        "/v1/users/me/meeting-notes/note_share_1/comments",
        %{"content" => "Bagus", "userName" => "Tester"},
        token
      )

    assert comment.status == 200
    comment_id = json_body(comment)["comment"]["id"]

    listed = request(:get, "/v1/users/me/meeting-notes/note_share_1/comments", nil, token)
    assert [%{"content" => "Bagus"}] = json_body(listed)["comments"]

    deleted =
      request(
        :delete,
        "/v1/users/me/meeting-notes/note_share_1/comments/#{comment_id}",
        nil,
        token
      )

    assert deleted.status == 200

    share =
      request(
        :post,
        "/v1/users/me/meeting-notes/note_share_1/share",
        %{"colonyId" => "hub_test", "role" => "edit"},
        token
      )

    assert share.status == 200

    shares = request(:get, "/v1/users/me/meeting-notes/note_share_1/shares", nil, token)
    assert [%{"colonyId" => "hub_test", "role" => "edit"}] = json_body(shares)["shares"]

    unshare =
      request(
        :delete,
        "/v1/users/me/meeting-notes/note_share_1/share/hub_test",
        nil,
        token
      )

    assert unshare.status == 200
  end
end
