defmodule AnticeilWeb.CommunityEngineFriendRequestsTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.FriendRequests

  setup do
    for table <- [
          "anticeil_friends",
          "anticeil_friend_requests",
          "anticeil_blocked_users",
          "anticeil_community_channels",
          "anticeil_community_messages"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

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
      "TRUNCATE anticeil_friends, anticeil_friend_requests, anticeil_blocked_users, anticeil_community_channels, anticeil_community_messages CASCADE"
    )

    :ok
  end

  test "friend requests are sent and auto-accepted on mutual intent" do
    user_a = sign_up("freq-a@example.com")
    user_b = sign_up("freq-b@example.com")

    assert {:error, 400, _} =
             FriendRequests.send_friend_request(user_a["id"], %{"targetUserId" => user_a["id"]})

    assert {:ok, sent} =
             FriendRequests.send_friend_request(user_a["id"], %{"targetUserId" => user_b["id"]})

    assert sent.success == true

    [[pending]] = Repo.query!("SELECT COUNT(*) FROM anticeil_friend_requests").rows
    assert pending == 1

    assert {:ok, repeated} =
             FriendRequests.send_friend_request(user_a["id"], %{"targetUserId" => user_b["id"]})

    assert repeated.alreadySent == true
    assert repeated.message =~ "sudah dikirim"

    [[still_one]] = Repo.query!("SELECT COUNT(*) FROM anticeil_friend_requests").rows
    assert still_one == 1

    assert {:ok, auto} =
             FriendRequests.send_friend_request(user_b["id"], %{"targetUserId" => user_a["id"]})

    assert auto.autoAccepted == true

    [[remaining]] = Repo.query!("SELECT COUNT(*) FROM anticeil_friend_requests").rows
    assert remaining == 0

    [[friendships]] = Repo.query!("SELECT COUNT(*) FROM anticeil_friends").rows
    assert friendships == 2
  end

  test "accepting a request creates friendship and delivers the note" do
    sender = sign_up("freq-note-sender@example.com")
    receiver = sign_up("freq-note-receiver@example.com")
    stranger = sign_up("freq-note-stranger@example.com")

    Repo.query!(
      """
      INSERT INTO anticeil_friend_requests (id, sender_id, sender_name, sender_username, receiver_id, receiver_name, note)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      """,
      [
        "freq_note_1",
        sender["id"],
        "Sender",
        "sender",
        receiver["id"],
        "Receiver",
        "Halo dari sender"
      ]
    )

    assert {:error, 403, _} = FriendRequests.accept_friend_request(stranger["id"], "freq_note_1")

    assert {:ok, %{success: true, friendId: friend_id}} =
             FriendRequests.accept_friend_request(receiver["id"], "freq_note_1")

    assert friend_id == sender["id"]

    [[friendships]] = Repo.query!("SELECT COUNT(*) FROM anticeil_friends").rows
    assert friendships == 2

    [[request_count]] = Repo.query!("SELECT COUNT(*) FROM anticeil_friend_requests").rows
    assert request_count == 0

    [[dm_count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE content = $1", [
        "Halo dari sender"
      ]).rows

    assert dm_count == 1
  end

  test "blocked users cannot send friend requests" do
    user_a = sign_up("freq-block-a@example.com")
    user_b = sign_up("freq-block-b@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_blocked_users (id, user_id, blocked_user_id) VALUES ($1, $2, $3)|,
      ["blk_1", user_a["id"], user_b["id"]]
    )

    assert {:error, 403, _} =
             FriendRequests.send_friend_request(user_b["id"], %{"targetUserId" => user_a["id"]})
  end
end
