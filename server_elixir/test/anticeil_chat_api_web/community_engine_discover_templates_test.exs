defmodule AnticeilChatApiWeb.CommunityEngineDiscoverTemplatesTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.DiscoverTemplates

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
end
