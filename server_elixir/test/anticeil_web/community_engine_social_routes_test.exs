defmodule AnticeilWeb.CommunityEngineSocialRoutesTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Runtime.State

  setup do
    for table <- [
          "anticeil_friends",
          "anticeil_friend_requests",
          "anticeil_blocked_users",
          "anticeil_message_requests",
          "anticeil_community_channels",
          "anticeil_community_messages",
          "anticeil_community_hubs",
          "anticeil_community_members"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      is_public BOOLEAN DEFAULT TRUE,
      visibility VARCHAR DEFAULT 'public',
      boosts_count INT DEFAULT 0,
      boost_tier INT DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE (hub_id, user_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_friends (
      id VARCHAR(128) PRIMARY KEY,
      user_id VARCHAR(128) NOT NULL,
      friend_id VARCHAR(128) NOT NULL,
      friend_name VARCHAR(256) NOT NULL,
      friend_username VARCHAR(128),
      friend_avatar TEXT,
      friend_email VARCHAR(256),
      status VARCHAR(32) DEFAULT 'accepted',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE (user_id, friend_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_friend_requests (
      id VARCHAR(128) PRIMARY KEY,
      sender_id VARCHAR(128) NOT NULL,
      sender_name VARCHAR(256) NOT NULL,
      sender_username VARCHAR(128),
      sender_avatar TEXT,
      receiver_id VARCHAR(128) NOT NULL,
      receiver_name VARCHAR(256),
      note TEXT,
      status VARCHAR(32) DEFAULT 'pending',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_blocked_users (
      id VARCHAR(128) PRIMARY KEY,
      user_id VARCHAR(128) NOT NULL,
      blocked_user_id VARCHAR(128) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE (user_id, blocked_user_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_message_requests (
      id VARCHAR(128) PRIMARY KEY,
      receiver_id VARCHAR(128) NOT NULL,
      sender_id VARCHAR(128) NOT NULL,
      sender_name VARCHAR(256) NOT NULL,
      sender_username VARCHAR(128),
      sender_avatar TEXT,
      initial_message TEXT NOT NULL,
      is_spam BOOLEAN DEFAULT FALSE,
      mutual_servers INT DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      name VARCHAR,
      category VARCHAR,
      hub_id VARCHAR,
      is_direct_message BOOLEAN DEFAULT FALSE,
      dm_user_id VARCHAR(128),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_messages (
      id VARCHAR(128) PRIMARY KEY,
      channel_id VARCHAR(128),
      sender_id VARCHAR(128),
      sender_name VARCHAR,
      sender_email VARCHAR,
      sender_avatar TEXT,
      sender_role VARCHAR,
      content TEXT,
      attachments TEXT DEFAULT '[]',
      reactions TEXT DEFAULT '{}',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      reply_to TEXT
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_friends, anticeil_friend_requests, anticeil_blocked_users, anticeil_message_requests, anticeil_community_channels, anticeil_community_messages, anticeil_community_hubs, anticeil_community_members CASCADE"
    )

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_user_profiles (
      user_id VARCHAR(128) PRIMARY KEY,
      widgets JSONB
    )
    """)

    Repo.query!(
      "ALTER TABLE anticeil_user_profiles ADD COLUMN IF NOT EXISTS widgets JSONB"
    )

    State.put(:db_ready, true)
    :ok
  end

  test "friend, block and message request features work over HTTP" do
    user_a = sign_up("social-routes-a@example.com")
    user_b = sign_up("social-routes-b@example.com")

    sent =
      request(
        :post,
        "/v1/community/friends/request",
        %{"targetUserId" => user_b["id"]},
        user_a["token"]
      )

    assert sent.status == 200
    assert json_body(sent)["success"] == true

    requests = request(:get, "/v1/community/friends/requests", nil, user_b["token"])
    assert requests.status == 200
    incoming = Enum.find(json_body(requests), &(&1["direction"] == "incoming"))
    assert incoming["senderId"] == user_a["id"]

    accepted =
      request(
        :post,
        "/v1/community/friends/request/#{incoming["id"]}/accept",
        nil,
        user_b["token"]
      )

    assert accepted.status == 200

    friends = request(:get, "/v1/community/friends", nil, user_a["token"])
    assert friends.status == 200
    assert Enum.any?(json_body(friends), &(&1["id"] == user_b["id"]))

    deleted =
      request(:delete, "/v1/community/friends/#{user_b["id"]}", nil, user_a["token"])

    assert deleted.status == 200

    blocked =
      request(
        :post,
        "/v1/community/users/block",
        %{"targetUserId" => user_b["id"]},
        user_a["token"]
      )

    assert blocked.status == 200

    blocked_list = request(:get, "/v1/community/users/blocked", nil, user_a["token"])
    assert blocked_list.status == 200
    assert Enum.any?(json_body(blocked_list), &(&1["id"] == user_b["id"]))

    unblocked =
      request(:delete, "/v1/community/users/block/#{user_b["id"]}", nil, user_a["token"])

    assert unblocked.status == 200

    Repo.query!(
      """
      INSERT INTO anticeil_message_requests (id, receiver_id, sender_id, sender_name, sender_username, initial_message)
      VALUES ($1, $2, $3, $4, $5, $6)
      """,
      [
        "mreq_http_1",
        user_b["id"],
        user_a["id"],
        "Pengirim",
        "pengirim",
        "Halo dari pengirim"
      ]
    )

    message_requests = request(:get, "/v1/community/message-requests", nil, user_b["token"])
    assert message_requests.status == 200
    assert Enum.any?(json_body(message_requests), &(&1["id"] == "mreq_http_1"))

    accepted_message =
      request(:post, "/v1/community/message-requests/mreq_http_1/accept", nil, user_b["token"])

    assert accepted_message.status == 200
    assert json_body(accepted_message)["success"] == true
  end

  test "colonies are listed and members can leave over HTTP" do
    owner = sign_up("colony-routes-owner@example.com")
    member = sign_up("colony-routes-member@example.com")

    Repo.query!(
      "INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)",
      ["hub_http_leave", owner["id"], "HTTP Leave Hub"]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, $4)",
      ["mem_http_owner", "hub_http_leave", owner["id"], "owner"]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, $4)",
      ["mem_http_member", "hub_http_leave", member["id"], "member"]
    )

    listed = request(:get, "/v1/colony/colonies", nil, member["token"])
    assert listed.status == 200
    assert Enum.any?(json_body(listed), &(&1["id"] == "hub_http_leave"))

    left =
      request(
        :post,
        "/v1/colony/colonies/hub_http_leave/leave",
        %{"userId" => member["id"]},
        member["token"]
      )

    assert left.status == 200
    assert json_body(left)["success"] == true

    [[count]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
        ["hub_http_leave", member["id"]]
      ).rows

    assert count == 0
  end
end
