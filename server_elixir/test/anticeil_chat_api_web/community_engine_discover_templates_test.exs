defmodule AnticeilChatApiWeb.CommunityEngineDiscoverTemplatesTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.{DiscoverTemplates, HubCreate}

  setup do
    for table <- [
          "anticeil_community_hubs",
          "anticeil_community_members",
          "anticeil_community_channels",
          "anticeil_community_roles",
          "anticeil_colony_templates",
          "anticeil_community_audit_log"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      description TEXT,
      icon_type VARCHAR,
      initials VARCHAR,
      invite_code VARCHAR,
      custom_invite_vanity VARCHAR,
      color VARCHAR,
      tags TEXT DEFAULT '[]',
      emojis TEXT DEFAULT '[]',
      boost_tier INT DEFAULT 0,
      boosts_count INT DEFAULT 0,
      is_public BOOLEAN DEFAULT TRUE,
      visibility VARCHAR DEFAULT 'public',
      banner_url TEXT,
      server_banner_url TEXT,
      invite_background_url TEXT,
      icon_url TEXT,
      template_settings TEXT DEFAULT '{}',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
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
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      description TEXT,
      category VARCHAR,
      type VARCHAR DEFAULT 'text',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_roles (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      color VARCHAR,
      permissions TEXT,
      position INT DEFAULT 0
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_colony_templates (
      code VARCHAR(64) PRIMARY KEY,
      hub_id VARCHAR(128) NOT NULL,
      name VARCHAR(128) NOT NULL,
      description TEXT DEFAULT '',
      creator_name VARCHAR(128) DEFAULT 'Admin',
      usage_count INT DEFAULT 0,
      blueprint TEXT DEFAULT '{}',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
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
      "TRUNCATE anticeil_community_hubs, anticeil_community_members, anticeil_community_channels, anticeil_community_roles, anticeil_colony_templates, anticeil_community_audit_log CASCADE"
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS engagement_settings JSONB|
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS platform_id VARCHAR(128)|
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS is_direct_message BOOLEAN DEFAULT FALSE|
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS platform_id VARCHAR(128)|
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS is_private BOOLEAN DEFAULT FALSE|
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_members ADD COLUMN IF NOT EXISTS role_label VARCHAR|
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_members ADD COLUMN IF NOT EXISTS platform_id VARCHAR(128)|
    )

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_messages (
      id VARCHAR(128) PRIMARY KEY,
      channel_id VARCHAR(128),
      sender_id VARCHAR(128),
      sender_name VARCHAR,
      sender_email VARCHAR,
      sender_avatar TEXT,
      sender_role VARCHAR,
      content TEXT,
      attachments JSONB,
      reactions JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      reply_to TEXT
    )
    """)

    Repo.query!("TRUNCATE anticeil_community_messages CASCADE")

    AnticeilChatApi.Features.Community.Engine.State.put(:db_ready, true)

    :ok
  end

  test "discover lists public colonies with filters" do
    owner = sign_up("discover-owner@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name, description, tags) VALUES ($1, $2, $3, $4, $5)|,
      ["hub_pub", owner["id"], "Gaming Hub", "Tempat main game", Jason.encode!(["gaming"])]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name, visibility) VALUES ($1, $2, $3, 'private')|,
      ["hub_priv", owner["id"], "Private Hub"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["anticeil", owner["id"], "Pesan Langsung"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["mem_disc", "hub_pub", owner["id"]]
    )

    all = DiscoverTemplates.get_discover_colonies(%{})
    ids = Enum.map(all, & &1["id"])
    assert "hub_pub" in ids
    refute "hub_priv" in ids
    refute "anticeil" in ids

    hub = Enum.find(all, &(&1["id"] == "hub_pub"))
    assert hub["membersCount"] == 1
    assert hub["tags"] == ["gaming"]

    assert Enum.map(DiscoverTemplates.get_discover_colonies(%{"q" => "gaming"}), & &1["id"]) == [
             "hub_pub"
           ]

    assert DiscoverTemplates.get_discover_colonies(%{"q" => "tidak-ada"}) == []

    assert Enum.map(
             DiscoverTemplates.get_discover_colonies(%{"category" => "gaming"}),
             & &1["id"]
           ) == [
             "hub_pub"
           ]
  end

  test "templates can be synced, read and deleted by managers" do
    owner = sign_up("template-owner@example.com")
    outsider = sign_up("template-outsider@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["hub_tpl", owner["id"], "Template Hub"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, category) VALUES ($1, $2, $3, $4)|,
      ["ch_tpl", "hub_tpl", "umum", "CHANNELS"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_roles (id, hub_id, name, color, permissions) VALUES ($1, $2, $3, $4, $5)|,
      ["role_tpl", "hub_tpl", "Moderator", "#ff0000", Jason.encode!(["KICK_MEMBERS"])]
    )

    assert {:error, 403, _} =
             DiscoverTemplates.create_or_sync_template(outsider["id"], "hub_tpl", %{
               "name" => "Nope"
             })

    assert {:ok, result} =
             DiscoverTemplates.create_or_sync_template(owner["id"], "hub_tpl", %{
               "name" => "Template Saya"
             })

    assert result.code == "tpl-hub_tp"

    assert result.blueprint["channels"] == [
             %{"name" => "umum", "description" => "", "category" => "CHANNELS", "type" => "text"}
           ]

    assert hd(result.blueprint["roles"])["name"] == "Moderator"

    template = DiscoverTemplates.get_template(result.code)
    assert template["name"] == "Template Saya"

    [[settings]] =
      Repo.query!("SELECT template_settings FROM anticeil_community_hubs WHERE id = $1", [
        "hub_tpl"
      ]).rows

    assert Jason.decode!(settings)["code"] == result.code

    assert {:ok, %{success: true}} = DiscoverTemplates.delete_template(owner["id"], "hub_tpl")
    assert DiscoverTemplates.get_template(result.code) == nil
  end

  test "creating a hub provisions channels, member, engagement and system tips" do
    user = sign_up("hub-create@example.com")

    assert {:ok, 201, hub} =
             HubCreate.create_hub(user["id"], %{"name" => "Hub Baru", "isPublic" => true})

    assert String.starts_with?(hub["id"], "hub_")
    assert String.length(hub["inviteCode"]) == 8
    assert hub["initials"] == "HU"
    assert hub["defaultChannel"]["name"] == "general"
    assert hub["engagementSettings"]["systemChannelId"] == hub["defaultChannel"]["id"]

    [[hub_count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_hubs WHERE id = $1", [hub["id"]]).rows

    assert hub_count == 1

    [[channel_count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_channels WHERE hub_id = $1", [
        hub["id"]
      ]).rows

    assert channel_count == 2

    [[member_count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_members WHERE hub_id = $1", [hub["id"]]).rows

    assert member_count == 1

    hub_kv = AnticeilChatApi.Core.Kv.get("colony_hubs_kv", [])
    assert Enum.any?(hub_kv, &(&1["id"] == hub["id"]))

    messages = AnticeilChatApi.Core.Kv.get("colony_messages_kv", %{})
    assert length(messages[hub["defaultChannel"]["id"]]) == 1
    assert hd(messages[hub["defaultChannel"]["id"]])["senderRole"] == "system"

    assert {:error, 400, _} = HubCreate.create_hub(user["id"], %{})
  end

  test "using a template creates a new hub with blueprint channels" do
    owner = sign_up("template-user-owner@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["hub_template_src", owner["id"], "Template Source"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, category) VALUES ($1, $2, $3, $4)|,
      ["ch_tpl_src", "hub_template_src", "pengumuman", "INFORMATION"]
    )

    {:ok, template} =
      DiscoverTemplates.create_or_sync_template(owner["id"], "hub_template_src", %{
        "name" => "Blueprint"
      })

    consumer = sign_up("template-consumer@example.com")

    assert {:ok, 201, new_hub} =
             HubCreate.use_template(consumer["id"], template.code, %{"name" => "Hasil Template"})

    assert new_hub["name"] == "Hasil Template"
    assert new_hub["role"] == "owner"
    assert length(new_hub["channels"]) == 1
    assert hd(new_hub["channels"])["name"] == "pengumuman"

    [[member_count]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
        [
          new_hub["id"],
          consumer["id"]
        ]
      ).rows

    assert member_count == 1

    refreshed = DiscoverTemplates.get_template(template.code)
    assert refreshed["usageCount"] == 1

    assert {:error, 404, _} = HubCreate.use_template(consumer["id"], "template-tidak-ada", %{})
  end
end
