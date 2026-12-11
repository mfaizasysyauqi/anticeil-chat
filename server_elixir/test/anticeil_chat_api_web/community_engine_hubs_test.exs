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
end
