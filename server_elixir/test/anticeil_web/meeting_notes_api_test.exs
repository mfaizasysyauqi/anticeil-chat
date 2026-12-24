defmodule AnticeilWeb.MeetingNotesApiTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  setup do
    Anticeil.Features.Community.Engine.Schema.ensure_schema()
    :ok
  end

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

    updated =
      request(
        :put,
        "/v1/users/me/meeting-notes/note_share_1/comments/#{comment_id}",
        %{"content" => "Bagus sekali"},
        token
      )

    assert updated.status == 200
    assert json_body(updated)["comment"]["content"] == "Bagus sekali"

    stranger = sign_up("meeting-notes-stranger@example.com")

    forbidden =
      request(
        :put,
        "/v1/users/me/meeting-notes/note_share_1/comments/#{comment_id}",
        %{"content" => "Diubah orang lain"},
        stranger["token"]
      )

    assert forbidden.status == 404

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

  test "comment mentions notify the mentioned user" do
    owner = sign_up("mention-owner@example.com")
    member = sign_up("mention-member@example.com")
    token = owner["token"]

    request(
      :post,
      "/v1/users/me/meeting-notes",
      %{"id" => "note_mention_1", "title" => "Rapat"},
      token
    )

    request(
      :post,
      "/v1/users/me/meeting-notes/note_mention_1/share",
      %{"colonyId" => "hub_mention", "role" => "comment"},
      token
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
      ["mem_mention_#{member["id"]}", "hub_mention", member["id"]]
    )

    username =
      request(:get, "/v1/users/me", nil, member["token"])
      |> json_body()
      |> Map.fetch!("username")

    response =
      request(
        :post,
        "/v1/users/me/meeting-notes/note_mention_1/comments",
        %{"content" => "@#{username} tolong cek", "userName" => "Owner"},
        token
      )

    assert response.status == 200

    notifications = Anticeil.Core.Kv.get("community_notifications_#{member["id"]}", [])
    assert Enum.any?(notifications, &(&1["type"] == "mention"))
  end
end
