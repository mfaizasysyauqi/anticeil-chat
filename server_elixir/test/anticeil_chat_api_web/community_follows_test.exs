defmodule AnticeilChatApiWeb.CommunityFollowsTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  setup do
    for table <- [
          "anticeil_community_channels",
          "anticeil_community_hubs",
          "anticeil_community_members",
          "anticeil_community_messages",
          "anticeil_community_audit_log"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      icon_url VARCHAR,
      is_public BOOLEAN DEFAULT TRUE,
      safety_settings JSONB,
      boosts_count INT DEFAULT 0,
      boost_tier INT DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      description VARCHAR,
      type VARCHAR DEFAULT 'text',
      is_announcement BOOLEAN DEFAULT FALSE,
      is_direct_message BOOLEAN DEFAULT FALSE,
      is_private BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_messages (
      id VARCHAR(128) PRIMARY KEY,
      channel_id VARCHAR(128),
      sender_id VARCHAR(128),
      sender_name VARCHAR,
      content TEXT,
      attachments JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_audit_log (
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

    Repo.query!(
      "TRUNCATE anticeil_community_channels, anticeil_community_hubs, anticeil_community_members, anticeil_community_messages, anticeil_community_audit_log CASCADE"
    )

    :ok
  end

  test "follow, update, test and unfollow an announcement channel" do
    owner = sign_up("follow-owner@example.com")
    outsider = sign_up("follow-outsider@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name, is_public) VALUES ($1, $2, $3, TRUE)|,
      ["hub_target", owner["id"], "Target Hub"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name, is_public) VALUES ($1, $2, $3, TRUE)|,
      ["hub_source", outsider["id"], "Source Hub"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, is_announcement, is_private, is_direct_message) VALUES ($1, $2, $3, TRUE, FALSE, FALSE)|,
      ["ch_source", "hub_source", "pengumuman"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, is_announcement, is_private, is_direct_message) VALUES ($1, $2, $3, FALSE, FALSE, FALSE)|,
      ["ch_normal", "hub_source", "umum"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, is_announcement, is_private, is_direct_message) VALUES ($1, $2, $3, FALSE, FALSE, FALSE)|,
      ["ch_target", "hub_target", "info"]
    )

    listed = request(:get, "/v1/colony/announcement-channels", nil, owner["token"])
    assert listed.status == 200
    assert Enum.any?(json_body(listed), &(&1["id"] == "ch_source"))

    followed =
      request(
        :post,
        "/v1/channels/ch_source/follow",
        %{"targetColonyId" => "hub_target", "targetChannelId" => "ch_target"},
        owner["token"]
      )

    assert followed.status == 200
    follow = json_body(followed)
    assert follow["sourceChannelId"] == "ch_source"
    assert follow["targetChannelId"] == "ch_target"
    assert follow["sourceColonyName"] == "Source Hub"

    duplicate =
      request(
        :post,
        "/v1/colony/channels/ch_source/follow",
        %{"targetColonyId" => "hub_target", "targetChannelId" => "ch_target"},
        owner["token"]
      )

    assert json_body(duplicate)["id"] == follow["id"]

    denied =
      request(
        :post,
        "/v1/channels/ch_source/follow",
        %{"targetColonyId" => "hub_target", "targetChannelId" => "ch_target"},
        outsider["token"]
      )

    assert denied.status == 403

    not_announcement =
      request(
        :post,
        "/v1/channels/ch_normal/follow",
        %{"targetColonyId" => "hub_target", "targetChannelId" => "ch_target"},
        owner["token"]
      )

    assert not_announcement.status == 403
    assert json_body(not_announcement)["error"] == "INVALID_FOLLOW_SOURCE"

    list = request(:get, "/v1/colonies/hub_target/followed-channels", nil, owner["token"])
    assert length(json_body(list)) == 1

    paused =
      request(
        :put,
        "/v1/colonies/hub_target/followed-channels/#{follow["id"]}",
        %{"enabled" => false},
        owner["token"]
      )

    assert json_body(paused)["enabled"] == false

    test_paused =
      request(
        :post,
        "/v1/colonies/hub_target/followed-channels/#{follow["id"]}/test",
        %{},
        owner["token"]
      )

    assert test_paused.status == 400
    assert json_body(test_paused)["error"] == "FOLLOW_PAUSED"

    request(
      :put,
      "/v1/colonies/hub_target/followed-channels/#{follow["id"]}",
      %{"enabled" => true},
      owner["token"]
    )

    test_ok =
      request(
        :post,
        "/v1/colonies/hub_target/followed-channels/#{follow["id"]}/test",
        %{},
        owner["token"]
      )

    assert test_ok.status == 200
    assert json_body(test_ok)["ok"] == true
    assert json_body(test_ok)["follow"]["deliveryCount"] == 1

    target_messages = AnticeilChatApi.Core.Kv.get("colony_messages_ch_target", [])
    assert length(target_messages) == 1
    assert hd(target_messages)["senderRole"] == "bot"

    deleted =
      request(
        :delete,
        "/v1/colonies/hub_target/followed-channels/#{follow["id"]}",
        nil,
        owner["token"]
      )

    assert deleted.status == 200

    assert request(:get, "/v1/colonies/hub_target/followed-channels", nil, owner["token"])
           |> json_body() == []
  end
end
