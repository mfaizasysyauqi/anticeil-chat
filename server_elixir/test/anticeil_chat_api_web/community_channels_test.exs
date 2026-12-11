defmodule AnticeilChatApiWeb.CommunityChannelsTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_community_channels CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      is_private BOOLEAN DEFAULT FALSE,
      category VARCHAR,
      participants JSONB,
      permission_overwrites JSONB,
      invite_code VARCHAR,
      custom_invite_vanity VARCHAR
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      safety_settings JSONB,
      boosts_count INT DEFAULT 0,
      boost_tier INT DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_members CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
      nickname VARCHAR,
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_audit_log (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      action VARCHAR,
      actor_id VARCHAR(128),
      actor_name VARCHAR,
      actor_avatar VARCHAR,
      target_id VARCHAR(128),
      target_name VARCHAR,
      details JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_threads (
      id VARCHAR(128) PRIMARY KEY,
      title VARCHAR,
      content TEXT,
      is_locked BOOLEAN DEFAULT FALSE,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_community_channels, anticeil_community_hubs, anticeil_community_members, anticeil_community_audit_log, anticeil_community_threads CASCADE"
    )

    :ok
  end

  test "stage lifecycle and hand raise" do
    owner = sign_up("stage-owner@example.com")
    member = sign_up("stage-member@example.com")
    setup_colony("hub_stage", owner, member, "ch_stage")

    default = request(:get, "/v1/colony/channels/ch_stage/stage", nil, member["token"])
    assert default.status == 200
    assert json_body(default)["status"] == "waiting"

    started =
      request(
        :post,
        "/v1/colony/channels/ch_stage/stage/start",
        %{"topic" => "Diskusi Umum"},
        owner["token"]
      )

    assert started.status == 200
    assert json_body(started)["status"] == "live"
    assert json_body(started)["topic"] == "Diskusi Umum"

    denied =
      request(:post, "/v1/colony/channels/ch_stage/stage/start", %{}, member["token"])

    assert denied.status == 403

    topic =
      request(
        :put,
        "/v1/colony/channels/ch_stage/stage/topic",
        %{"topic" => "Topik Baru"},
        owner["token"]
      )

    assert json_body(topic)["topic"] == "Topik Baru"

    AnticeilChatApi.Core.Kv.set("colony_stage_ch_stage", %{
      "channelId" => "ch_stage",
      "status" => "live",
      "topic" => "Topik Baru",
      "speakers" => [],
      "audience" => [%{"id" => member["id"], "isHandRaised" => false}]
    })

    raised =
      request(
        :post,
        "/v1/colony/channels/ch_stage/stage/hand-raise",
        %{"isHandRaised" => true},
        member["token"]
      )

    assert hd(json_body(raised)["audience"])["isHandRaised"] == true

    ended =
      request(:post, "/v1/colony/channels/ch_stage/stage/end", %{}, owner["token"])

    assert json_body(ended)["status"] == "waiting"
  end

  test "thread update enforces authorship or manage_messages" do
    owner = sign_up("thread-owner@example.com")
    author = sign_up("thread-author@example.com")
    other = sign_up("thread-other@example.com")
    setup_colony("hub_thread", owner, author, "ch_thread")
    add_member("hub_thread", other, "member")

    AnticeilChatApi.Core.Kv.set("colony_threads_ch_thread", [
      %{"id" => "th_1", "authorId" => author["id"], "title" => "Lama", "content" => "Isi lama"}
    ])

    updated =
      request(
        :put,
        "/v1/colony/channels/ch_thread/threads/th_1",
        %{"title" => "Baru"},
        author["token"]
      )

    assert updated.status == 200
    assert json_body(updated)["title"] == "Baru"

    denied =
      request(
        :put,
        "/v1/colony/channels/ch_thread/threads/th_1",
        %{"title" => "Lain"},
        other["token"]
      )

    assert denied.status == 403

    deleted =
      request(:delete, "/v1/colony/channels/ch_thread/threads/th_1", nil, owner["token"])

    assert deleted.status == 200
    assert json_body(deleted)["success"] == true
    assert AnticeilChatApi.Core.Kv.get("colony_threads_ch_thread", []) == []
  end

  test "kanban board persists per channel" do
    owner = sign_up("kanban-owner@example.com")
    setup_colony("hub_kanban", owner, owner, "ch_kanban")

    empty = request(:get, "/v1/channels/ch_kanban/kanban", nil, owner["token"])
    assert json_body(empty)["cards"] == []

    cards = [%{"id" => "card_1", "title" => "Tugas", "status" => "todo"}]

    saved =
      request(:put, "/v1/colony/channels/ch_kanban/kanban", %{"cards" => cards}, owner["token"])

    assert saved.status == 200
    assert json_body(saved)["cards"] == cards

    reread = request(:get, "/api/v1/channels/ch_kanban/kanban", nil, owner["token"])
    assert json_body(reread)["cards"] == cards
  end

  test "user notes are private per caller" do
    me = sign_up("note-me@example.com")
    target = sign_up("note-target@example.com")

    default = request(:get, "/v1/users/#{target["id"]}/note", nil, me["token"])
    assert json_body(default)["note"] == ""

    saved =
      request(:put, "/v1/users/#{target["id"]}/note", %{"note" => "Ingat dia"}, me["token"])

    assert saved.status == 200
    assert json_body(saved)["note"] == "Ingat dia"

    reread = request(:get, "/api/v1/colony/users/#{target["id"]}/note", nil, me["token"])
    assert json_body(reread)["note"] == "Ingat dia"

    other_view = request(:get, "/v1/users/#{target["id"]}/note", nil, target["token"])
    assert json_body(other_view)["note"] == ""
  end

  test "nickname can be set by self, owner, but not unrelated members" do
    owner = sign_up("nick-owner@example.com")
    member = sign_up("nick-member@example.com")
    other = sign_up("nick-other@example.com")
    setup_colony("hub_nick", owner, member, "ch_nick")
    add_member("hub_nick", other, "member")

    self_update =
      request(
        :put,
        "/v1/colonies/hub_nick/members/#{member["id"]}/nickname",
        %{"nickname" => "Diriku"},
        member["token"]
      )

    assert self_update.status == 200
    assert json_body(self_update)["nickname"] == "Diriku"

    denied =
      request(
        :put,
        "/v1/colonies/hub_nick/members/#{owner["id"]}/nickname",
        %{"nickname" => "Nakal"},
        other["token"]
      )

    assert denied.status == 403

    by_owner =
      request(
        :put,
        "/v1/colony/colonies/hub_nick/members/#{member["id"]}/nickname",
        %{"nickname" => "Dari Owner"},
        owner["token"]
      )

    assert by_owner.status == 200
    assert json_body(by_owner)["nickname"] == "Dari Owner"
  end

  test "member prune respects permissions and removes inactive members" do
    owner = sign_up("prune-owner@example.com")
    member = sign_up("prune-member@example.com")
    setup_colony("hub_prune", owner, member, "ch_prune")

    Repo.query!(
      ~s|UPDATE anticeil_community_members SET joined_at = $1 WHERE hub_id = $2 AND user_id = $3|,
      [DateTime.add(DateTime.utc_now(), -30, :day), "hub_prune", member["id"]]
    )

    denied =
      request(
        :post,
        "/v1/colonies/hub_prune/members/prune",
        %{"days" => 7},
        member["token"]
      )

    assert denied.status == 403

    dry =
      request(
        :post,
        "/v1/colonies/hub_prune/members/prune",
        %{"days" => 7, "dryRun" => true},
        owner["token"]
      )

    assert dry.status == 200
    dry_body = json_body(dry)
    assert dry_body["prunedCount"] == 1
    assert member["id"] in dry_body["prunedUserIds"]

    real =
      request(
        :post,
        "/api/v1/colonies/hub_prune/members/prune",
        %{"days" => 7},
        owner["token"]
      )

    assert real.status == 200
    assert json_body(real)["prunedCount"] == 1

    [[count]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
        ["hub_prune", member["id"]]
      ).rows

    assert count == 0
  end

  test "webhooks can be updated and regenerated by colony managers" do
    owner = sign_up("wh-owner@example.com")
    outsider = sign_up("wh-outsider@example.com")
    setup_colony("hub_wh", owner, owner, "ch_wh")

    webhook =
      AnticeilChatApi.Features.Community.Webhooks.create_colony_webhook(%{
        colonyId: "hub_wh",
        channelId: "ch_wh",
        name: "Hook Awal",
        userId: owner["id"],
        actorName: "Owner"
      })

    updated =
      request(
        :put,
        "/v1/colonies/hub_wh/webhooks/#{webhook.id}",
        %{"name" => "Hook Baru", "enabled" => false},
        owner["token"]
      )

    assert updated.status == 200
    updated_body = json_body(updated)
    assert updated_body["name"] == "Hook Baru"
    assert updated_body["enabled"] == false

    regenerated =
      request(
        :post,
        "/v1/colony/colonies/hub_wh/webhooks/#{webhook.id}/regenerate-token",
        %{},
        owner["token"]
      )

    assert regenerated.status == 200
    regenerated_body = json_body(regenerated)
    assert regenerated_body["token"] != webhook.token

    assert regenerated_body["url"] ==
             "/api/v1/webhooks/#{webhook.id}/#{regenerated_body["token"]}"

    denied =
      request(
        :put,
        "/v1/hubs/hub_wh/webhooks/#{webhook.id}",
        %{"name" => "Nakal"},
        outsider["token"]
      )

    assert denied.status == 403

    missing =
      request(
        :put,
        "/v1/colony/hubs/hub_wh/webhooks/wh_missing",
        %{"name" => "Tidak Ada"},
        owner["token"]
      )

    assert missing.status == 404
  end

  defp setup_colony(hub_id, owner, member, channel_id) do
    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      [hub_id, owner["id"], "Hub #{hub_id}"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, is_private) VALUES ($1, $2, $3, FALSE)|,
      [channel_id, hub_id, "general"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["mem_owner_#{hub_id}", hub_id, owner["id"]]
    )

    if member["id"] != owner["id"] do
      add_member(hub_id, member, "member")
    end
  end

  defp add_member(hub_id, user, role) do
    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, $4)|,
      ["mem_#{hub_id}_#{user["id"]}", hub_id, user["id"], role]
    )
  end
end
