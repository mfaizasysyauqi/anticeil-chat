defmodule AnticeilChatApiWeb.CommunityEngineHubsTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.{Hubs, Invites}

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_community_hubs CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      icon_url VARCHAR,
      invite_code VARCHAR,
      custom_invite_vanity VARCHAR,
      boost_tier INT DEFAULT 0,
      boosts_count INT DEFAULT 0,
      is_public BOOLEAN DEFAULT TRUE,
      visibility VARCHAR,
      tags JSONB,
      engagement_settings JSONB,
      safety_settings JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_invites CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_invites (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      code VARCHAR,
      status VARCHAR DEFAULT 'active'
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_channels CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      type VARCHAR DEFAULT 'text',
      is_direct_message BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_community_hubs, anticeil_community_invites, anticeil_community_channels CASCADE"
    )

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_friends (
      id VARCHAR(128) PRIMARY KEY,
      user_id VARCHAR(128),
      friend_id VARCHAR(128),
      status VARCHAR(32) DEFAULT 'accepted',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      ~s|ALTER TABLE anticeil_friends ADD COLUMN IF NOT EXISTS status VARCHAR(32) DEFAULT 'accepted'|
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_friends ADD COLUMN IF NOT EXISTS friend_name VARCHAR(256) DEFAULT ''|
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_friends ADD COLUMN IF NOT EXISTS friend_username VARCHAR(128)|
    )

    Repo.query!(~s|ALTER TABLE anticeil_friends ADD COLUMN IF NOT EXISTS friend_avatar TEXT|)

    Repo.query!(
      ~s|ALTER TABLE anticeil_friends ADD COLUMN IF NOT EXISTS friend_email VARCHAR(256)|
    )

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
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

    Repo.query!(
      "TRUNCATE anticeil_friends, anticeil_community_members, anticeil_community_audit_log CASCADE"
    )

    AnticeilChatApi.Features.Community.Engine.State.put(:memory_hubs, [])

    :ok
  end

  test "engagement settings normalize with defaults" do
    defaults = Hubs.normalize_engagement_settings(nil)
    assert defaults["sendWelcomeMessage"] == true
    assert defaults["activityFeedEnabled"] == true
    assert defaults["defaultNotifications"] == "all"
    assert defaults["afkTimeout"] == 300
    assert defaults["widgetEnabled"] == false

    custom =
      Hubs.normalize_engagement_settings(%{
        "sendWelcomeMessage" => false,
        "defaultNotifications" => "mentions",
        "afkTimeout" => 60,
        "widgetEnabled" => true
      })

    assert custom["sendWelcomeMessage"] == false
    assert custom["defaultNotifications"] == "mentions"
    assert custom["afkTimeout"] == 60
    assert custom["widgetEnabled"] == true
  end

  test "hub summary maps database rows" do
    row = %{
      "id" => "hub_1",
      "name" => "Sample Hub",
      "description" => "Deskripsi",
      "invite_code" => "abc123",
      "boost_tier" => 1,
      "boosts_count" => 2,
      "is_public" => true,
      "tags" => ["komunitas", "verified"],
      "engagement_settings" => %{"widgetEnabled" => true},
      "safety_settings" => %{"raidProtection" => %{"captchaOnJoin" => true}}
    }

    summary = Hubs.format_hub_summary(row, 5, "owner")
    assert summary["id"] == "hub_1"
    assert summary["name"] == "Sample Hub"
    assert summary["initials"] == "SA"
    assert summary["inviteCode"] == "abc123"
    assert summary["isPublic"] == true
    assert summary["visibility"] == "public"
    assert summary["boostTier"] == 1
    assert summary["boostsCount"] == 2
    assert summary["verified"] == true
    assert summary["membersCount"] == 5
    assert summary["role"] == "owner"
    assert summary["tags"] == ["komunitas", "verified"]
    assert summary["engagementSettings"] == %{"widgetEnabled" => true}
    refute Map.has_key?(summary, "stickers")
  end

  test "system channel resolution prefers the configured text channel" do
    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name) VALUES ($1, $2)|,
      ["hub_sys", "System Hub"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, type) VALUES ($1, $2, $3, $4)|,
      ["ch_text_1", "hub_sys", "umum", "text"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, type) VALUES ($1, $2, $3, $4)|,
      ["ch_voice", "hub_sys", "voice", "voice"]
    )

    hub = %{"id" => "hub_sys", "defaultChannelId" => "ch_voice"}
    assert Hubs.resolve_hub_system_channel_id(hub, %{}) == "ch_text_1"

    hub = %{"id" => "hub_sys", "defaultChannelId" => "ch_text_1"}

    assert Hubs.resolve_hub_system_channel_id(hub, %{"systemChannelId" => "ch_text_1"}) ==
             "ch_text_1"
  end

  test "invite target resolves primary, vanity, custom and reserved codes" do
    assert Invites.resolve_invite_target("anticeil") == nil
    assert Invites.resolve_invite_target("unknown-code") == nil

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, invite_code, custom_invite_vanity, boost_tier) VALUES ($1, $2, $3, $4, $5)|,
      ["hub_inv", "Invite Hub", "primary1", "vanity1", 3]
    )

    primary = Invites.resolve_invite_target("PRIMARY1")
    assert primary.kind == "primary"
    assert primary.hub["id"] == "hub_inv"

    vanity = Invites.resolve_invite_target("vanity1")
    assert vanity.kind == "vanity"

    Repo.query!(~s|UPDATE anticeil_community_hubs SET boost_tier = 0 WHERE id = $1|, ["hub_inv"])
    assert Invites.resolve_invite_target("vanity1") == nil

    Repo.query!(
      ~s|INSERT INTO anticeil_community_invites (id, hub_id, code) VALUES ($1, $2, $3)|,
      ["inv_1", "hub_inv", "custom9"]
    )

    custom = Invites.resolve_invite_target("custom9")
    assert custom.kind == "custom"
    assert custom.invite["code"] == "custom9"
    assert custom.hub["id"] == "hub_inv"
  end

  test "hub listing returns owned hubs, defaults for outsiders and all hubs for admins" do
    owner = sign_up("hubs-owner@example.com")
    outsider = sign_up("hubs-outsider@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["hub_list", owner["id"], "List Hub"]
    )

    owned = Hubs.get_hubs(owner["id"], nil)
    hub = Enum.find(owned, &(&1["id"] == "hub_list"))
    assert hub != nil
    assert hub["role"] == "owner"
    assert hub["membersCount"] >= 1

    outsider_hubs = Hubs.get_hubs(outsider["id"], nil)
    assert Enum.map(outsider_hubs, & &1["id"]) == ["anticeil"]

    previous = System.get_env("PLATFORM_ADMIN_EMAILS")

    System.put_env("PLATFORM_ADMIN_EMAILS", "hubs-owner@example.com")

    on_exit(fn ->
      if previous,
        do: System.put_env("PLATFORM_ADMIN_EMAILS", previous),
        else: System.delete_env("PLATFORM_ADMIN_EMAILS")
    end)

    all_hubs = Hubs.get_hubs(owner["id"], nil, true)
    assert Enum.any?(all_hubs, &(&1["id"] == "hub_list"))
  end

  test "accepted friends, display names and audit actions resolve" do
    user = sign_up("engine-user@example.com")
    friend = sign_up("engine-friend@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, status) VALUES ($1, $2, $3, $4, 'accepted')|,
      ["fr_1", user["id"], friend["id"], "Engine Friend"]
    )

    assert friend["id"] in AnticeilChatApi.Features.Community.Engine.Friends.resolve_accepted_friend_ids(
             user["id"]
           )

    AnticeilChatApi.Core.Kv.set("friends", [%{"friendId" => "kv_friend", "ownerId" => user["id"]}])

    assert "kv_friend" in AnticeilChatApi.Features.Community.Engine.Friends.resolve_accepted_friend_ids(
             user["id"]
           )

    assert AnticeilChatApi.Features.Community.Engine.Users.resolve_member_display_name(user["id"]) ==
             "engine-user Tester"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["hub_audit", user["id"], "Audit Hub"]
    )

    AnticeilChatApi.Features.Community.Audit.action(user["id"], "hub_audit", "TEST_ACTION", "", %{
      "foo" => "bar"
    })

    [[target_name]] =
      Repo.query!("SELECT target_name FROM anticeil_community_audit_log WHERE hub_id = $1", [
        "hub_audit"
      ]).rows

    assert target_name == "Audit Hub"
  end
end
