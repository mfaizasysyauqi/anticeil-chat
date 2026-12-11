defmodule AnticeilChatApiWeb.CommunityEngineModerationActionsTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.ModerationActions

  setup do
    for table <- [
          "anticeil_community_hubs",
          "anticeil_community_members",
          "anticeil_community_bans",
          "anticeil_community_channels",
          "anticeil_community_messages",
          "anticeil_colony_apps"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
      communication_disabled_until TIMESTAMP WITH TIME ZONE,
      timeout_reason VARCHAR,
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE (hub_id, user_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_bans (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128) NOT NULL,
      user_id VARCHAR(128) NOT NULL,
      user_name VARCHAR(256),
      user_email VARCHAR(256),
      reason TEXT DEFAULT '',
      banned_by_name VARCHAR(256) DEFAULT 'Admin',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE (hub_id, user_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      is_direct_message BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_messages (
      id VARCHAR(128) PRIMARY KEY,
      channel_id VARCHAR(128),
      sender_id VARCHAR(128),
      sender_name VARCHAR,
      sender_role VARCHAR,
      content TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_colony_apps (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      app_id VARCHAR(128),
      enabled BOOLEAN DEFAULT TRUE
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

    Repo.query!(
      "TRUNCATE anticeil_community_hubs, anticeil_community_members, anticeil_community_bans, anticeil_community_channels, anticeil_community_messages, anticeil_colony_apps, anticeil_community_audit_log CASCADE"
    )

    :ok
  end

  test "bans are created, listed and removed with message purge" do
    owner = sign_up("mod-owner@example.com")
    member = sign_up("mod-member@example.com")
    outsider = sign_up("mod-outsider@example.com")
    hub_id = "hub_mod"
    setup_colony(hub_id, owner, member)

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      [
        "ch_mod",
        hub_id,
        "umum"
      ]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content) VALUES ($1, $2, $3, $4, $5)",
      ["msg_mod", "ch_mod", member["id"], "Member", "pesan nakal"]
    )

    assert {:error, 403, _} =
             ModerationActions.create_ban(outsider["id"], hub_id, %{"userId" => member["id"]})

    assert {:error, 400, _} = ModerationActions.create_ban(owner["id"], hub_id, %{})

    assert {:ok, 201, ban} =
             ModerationActions.create_ban(owner["id"], hub_id, %{
               "userId" => member["id"],
               "reason" => "Spam",
               "deleteMessageDays" => 1
             })

    assert ban["userId"] == member["id"]
    assert ban["reason"] == "Spam"
    assert ban["deletedMessagesCount"] == 1

    [[msg_count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE id = $1", ["msg_mod"]).rows

    assert msg_count == 0

    [[member_count]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
        [
          hub_id,
          member["id"]
        ]
      ).rows

    assert member_count == 0

    assert {:ok, [listed]} = ModerationActions.get_bans(owner["id"], hub_id)
    assert listed["userId"] == member["id"]

    assert {:ok, %{success: true, userId: user_id}} =
             ModerationActions.delete_ban(owner["id"], hub_id, member["id"])

    assert user_id == member["id"]
    assert {:ok, []} = ModerationActions.get_bans(owner["id"], hub_id)
  end

  test "timeouts can be set, listed and removed" do
    owner = sign_up("to-owner@example.com")
    member = sign_up("to-member@example.com")
    hub_id = "hub_to"
    setup_colony(hub_id, owner, member)

    assert {:ok, result} =
             ModerationActions.timeout_member(owner["id"], hub_id, member["id"], %{
               "durationSeconds" => 300,
               "reason" => "Toxic"
             })

    assert result.timeout["userId"] == member["id"]
    assert result.timeout["reason"] == "Toxic"

    assert {:ok, [active]} = ModerationActions.get_timeouts(owner["id"], hub_id)
    assert active["userId"] == member["id"]

    assert {:ok, %{timeout: nil}} =
             ModerationActions.remove_timeout(owner["id"], hub_id, member["id"])

    assert {:ok, []} = ModerationActions.get_timeouts(owner["id"], hub_id)
  end

  test "audit log queries and stats reflect stored data" do
    owner = sign_up("audit-owner@example.com")
    member = sign_up("audit-member@example.com")
    hub_id = "hub_audit2"
    setup_colony(hub_id, owner, member)

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      [
        "ch_audit",
        hub_id,
        "umum"
      ]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, sender_role, content) VALUES ($1, $2, $3, $4, $5, $6)",
      ["msg_audit", "ch_audit", owner["id"], "Owner", "member", "halo"]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, sender_role, content) VALUES ($1, $2, $3, $4, $5, $6)",
      ["msg_audit_bot", "ch_audit", "bot_x", "Bot", "bot", "beep"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_colony_apps (id, hub_id, app_id, enabled) VALUES ($1, $2, $3, TRUE)|,
      ["app_audit", hub_id, "weather"]
    )

    ModerationActions.create_ban(owner["id"], hub_id, %{
      "userId" => member["id"],
      "reason" => "Aturan"
    })

    assert {:ok, %{items: items, total: total}} =
             ModerationActions.get_audit_log(owner["id"], hub_id)

    assert total >= 1
    assert Enum.any?(items, &(&1["action"] == "MEMBER_BAN"))

    assert {:ok, %{items: filtered}} =
             ModerationActions.get_audit_log(owner["id"], hub_id, %{"action" => "MEMBER_BAN"})

    assert Enum.all?(filtered, &(&1["action"] == "MEMBER_BAN"))

    outsider = sign_up("audit-outsider@example.com")
    assert {:error, 403, _} = ModerationActions.get_audit_log(outsider["id"], hub_id)

    assert {:ok, stats} = ModerationActions.get_stats(owner["id"], hub_id)
    assert stats.totalMessages == 2
    assert stats.totalChannels == 1
    assert stats.totalMembers == 1
    assert stats.totalBots == 1
    assert stats.botMessages == 1
    assert hd(stats.channelActivity)["messageCount"] == 2
  end

  defp setup_colony(hub_id, owner, member) do
    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3)|,
      [
        hub_id,
        "Hub #{hub_id}",
        owner["id"]
      ]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["mem_owner_#{hub_id}", hub_id, owner["id"]]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
      ["mem_member_#{hub_id}", hub_id, member["id"]]
    )
  end
end
