defmodule AnticeilWeb.StoriesApiTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  setup do
    Anticeil.Features.Stories.Data.Stories.ensure_table()
    Anticeil.Core.Db.query("TRUNCATE anticeil_stories, anticeil_story_views")
    :ok
  end

  test "creates, lists, views and deletes a story" do
    session = sign_up("stories@example.com")
    token = session["token"]

    created =
      request(
        :post,
        "/v1/users/me/stories",
        %{
          "mediaUrl" => "https://cdn.test/a.jpg",
          "mediaType" => "image",
          "caption" => "Halo",
          "privacy" => "friends"
        },
        token
      )

    assert created.status == 200
    story = json_body(created)["story"]
    assert story["mediaUrl"] == "https://cdn.test/a.jpg"
    assert story["viewCount"] == 0

    listed = request(:get, "/v1/users/me/stories", nil, token)
    assert [%{"id" => id}] = json_body(listed)["stories"]
    assert id == story["id"]

    updated =
      request(
        :put,
        "/v1/users/me/stories/#{story["id"]}",
        %{"caption" => "Halo lagi", "privacy" => "everyone"},
        token
      )

    assert updated.status == 200
    assert json_body(updated)["story"]["caption"] == "Halo lagi"
    assert json_body(updated)["story"]["privacy"] == "everyone"

    reacted = request(:post, "/v1/users/me/stories/#{story["id"]}/reactions", %{"emoji" => "🔥"}, token)
    assert reacted.status == 200

    with_reaction = request(:get, "/v1/users/me/stories", nil, token)
    assert [%{"reactions" => [%{"emoji" => "🔥", "count" => 1, "mine" => true}]}] = json_body(with_reaction)["stories"]

    unreacted =
      request(:delete, "/v1/users/me/stories/#{story["id"]}/reactions/%F0%9F%94%A5", nil, token)

    assert unreacted.status == 200

    viewed = request(:post, "/v1/users/me/stories/#{story["id"]}/view", nil, token)
    assert viewed.status == 200

    viewers = request(:get, "/v1/users/me/stories/#{story["id"]}/viewers", nil, token)
    assert [%{"userId" => _}] = json_body(viewers)["viewers"]

    deleted = request(:delete, "/v1/users/me/stories/#{story["id"]}", nil, token)
    assert deleted.status == 200

    empty = request(:get, "/v1/users/me/stories", nil, token)
    assert json_body(empty)["stories"] == []
  end

  test "friends-only stories stay hidden from strangers" do
    owner = sign_up("story-owner@example.com")
    stranger = sign_up("story-stranger@example.com")

    created =
      request(
        :post,
        "/v1/users/me/stories",
        %{"mediaUrl" => "https://cdn.test/b.jpg"},
        owner["token"]
      )

    assert created.status == 200
    story_id = json_body(created)["story"]["id"]

    hidden = request(:get, "/v1/users/me/stories", nil, stranger["token"])
    assert json_body(hidden)["stories"] == []

    denied = request(:post, "/v1/users/me/stories/#{story_id}/view", nil, stranger["token"])
    assert denied.status == 404

    public =
      request(
        :post,
        "/v1/users/me/stories",
        %{"mediaUrl" => "https://cdn.test/c.jpg", "privacy" => "everyone"},
        owner["token"]
      )

    assert public.status == 200

    visible = request(:get, "/v1/users/me/stories", nil, stranger["token"])
    assert [%{"privacy" => "everyone"}] = json_body(visible)["stories"]
  end
end
