defmodule AnticeilWeb.CommunityEngineUnreadMembersTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.{ChannelReads, Members, Unread}

  setup do
    for table <- [
          "anticeil_community_channels",
          "anticeil_community_messages",
          "anticeil_community_channel_reads",
          "project_member",
          "project_role"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Anticeil.Features.Billing.Tables.ensure_billing_tables()
    Anticeil.Features.Community.Boost.Ledger.ensure_schema()

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_notifications (
      id VARCHAR(128) PRIMARY KEY,
      user_id VARCHAR(128),
      actor_id VARCHAR(128),
      actor_name VARCHAR(256),
      actor_avatar TEXT,
      type VARCHAR(64) DEFAULT 'mention',
      title VARCHAR(256),
      summary TEXT DEFAULT '',
      channel_id VARCHAR(128),
      channel_name VARCHAR(128),
      hub_id VARCHAR(128),
      is_read BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      ~s|ALTER TABLE anticeil_notifications ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT FALSE|
    )

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      category VARCHAR,
      is_direct_message BOOLEAN DEFAULT FALSE,
      dm_user_id VARCHAR(128)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_messages (
      id VARCHAR(128) PRIMARY KEY,
      channel_id VARCHAR(128),
      sender_id VARCHAR(128),
      content TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_channel_reads (
      user_id VARCHAR(128) NOT NULL,
      channel_id VARCHAR(128) NOT NULL,
      last_read_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      PRIMARY KEY (user_id, channel_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE project_role (
      id VARCHAR(128) PRIMARY KEY,
      name VARCHAR
    )
    """)

    Repo.query!("""
    CREATE TABLE project_member (
      id VARCHAR(128) PRIMARY KEY,
      "userId" VARCHAR(128),
      "projectId" VARCHAR(128),
      "projectRoleId" VARCHAR(128)
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_community_channels, anticeil_community_messages, anticeil_community_channel_reads, anticeil_notifications, anticeil_community_boosters, anticeil_user_subscriptions, project_member, project_role CASCADE"
    )

    :ok
  end

  test "unread counts aggregate channels, servers, friends and notifications" do
    user_a = sign_up("unread-a@example.com")
    user_b = sign_up("unread-b@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      ["ch_unread", "hub_unread", "umum"]
    )

    dm_channel = "dm-#{user_a["id"]}-#{user_b["id"]}"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, is_direct_message, dm_user_id) VALUES ($1, $2, $3, TRUE, $4)|,
      [dm_channel, "anticeil", "dm", user_b["id"]]
    )

    for index <- 1..2 do
      Repo.query!(
        "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, content) VALUES ($1, $2, $3, $4)",
        ["msg_u#{index}", "ch_unread", user_b["id"], "halo #{index}"]
      )
    end

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, content) VALUES ($1, $2, $3, $4)",
      ["msg_dm", dm_channel, user_b["id"], "dm"]
    )

    {:ok, result} = Unread.get_unread_counts(user_a["id"])
    assert result.counts.channels["ch_unread"] == 2
    assert result.counts.servers["hub_unread"] == 2
    assert result.counts.friends[user_b["id"]] == 1
    assert result.counts.anticeil == 1
    assert result.counts.total == 3
    assert result.unreadCounts["ch_unread"] == 2

    Repo.query!(
      ~s|INSERT INTO anticeil_notifications (id, user_id, channel_id, actor_name, title, is_read) VALUES ($1, $2, $3, 'Tester', 'Notif channel', FALSE)|,
      ["notif_channel_unread", user_a["id"], "ch_unread"]
    )

    {:ok, _} = ChannelReads.mark_channel_read(user_a["id"], "ch_unread")

    assert Repo.query!(
             ~s|SELECT is_read FROM anticeil_notifications WHERE id = 'notif_channel_unread'|
           ).rows ==
             [[true]]

    {:ok, after_read} = Unread.get_unread_counts(user_a["id"])
    assert after_read.counts.channels["ch_unread"] == nil
    assert after_read.counts.anticeil == 1
    assert after_read.counts.total == 1

    Repo.query!(
      ~s|INSERT INTO anticeil_notifications (id, user_id, actor_name, title, is_read) VALUES ($1, $2, 'Tester', 'Notif lain', FALSE)|,
      ["notif_unrelated", user_a["id"]]
    )

    {:ok, with_unrelated} = Unread.get_unread_counts(user_a["id"])
    assert with_unrelated.counts.anticeil == 2
  end

  test "platform members list joins project roles, boosters and subscriptions" do
    user_a = sign_up("members-a@example.com")
    user_b = sign_up("members-b@example.com")

    Repo.query!(~s|INSERT INTO project_role (id, name) VALUES ($1, $2)|, ["role_admin", "Admin"])

    Repo.query!(
      ~s|INSERT INTO project_member (id, "userId", "projectId", "projectRoleId") VALUES ($1, $2, $3, $4)|,
      ["pm_1", user_a["id"], "project_1", "role_admin"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_boosters (id, hub_id, user_id, boost_count, started_at, expires_at, status, source) VALUES ($1, $2, $3, 1, NOW(), NOW() + INTERVAL '1 month', 'active', 'manual')|,
      ["bst_member", "hub_boost_member", user_a["id"]]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_user_subscriptions (user_id, plan_id, status) VALUES ($1, $2, 'active')|,
      [user_b["id"], "nectar_boost"]
    )

    members = Members.get_members(nil, nil)

    member_a = Enum.find(members, &(&1["id"] == user_a["id"]))
    member_b = Enum.find(members, &(&1["id"] == user_b["id"]))

    assert member_a != nil
    assert member_b != nil
    assert member_a["role"] == "platform_admin"
    assert member_a["roleLabel"] == "Admin Platform"
    assert member_a["status"] == "online"
    assert member_a["isBooster"] == true
    assert member_b["subscriptionPlan"] == "nectar_boost"
    assert member_a["email"] == "members-a@example.com"

    with_project = Members.get_members(nil, "project_1")
    assert Enum.find(with_project, &(&1["id"] == user_a["id"]))["projectRole"] == "Admin"
  end
end
