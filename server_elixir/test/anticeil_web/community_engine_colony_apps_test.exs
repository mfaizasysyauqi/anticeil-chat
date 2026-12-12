defmodule AnticeilChatApiWeb.CommunityEngineColonyAppsTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.ColonyApps

  setup do
    for table <- ["anticeil_community_hubs", "anticeil_community_members", "anticeil_colony_apps"] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      installed_apps TEXT,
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
      role_label VARCHAR,
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE (hub_id, user_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_colony_apps (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128) NOT NULL,
      app_id VARCHAR(128) NOT NULL,
      name VARCHAR(128) NOT NULL,
      description TEXT DEFAULT '',
      category VARCHAR(64) DEFAULT 'Utilities',
      icon TEXT,
      banner TEXT,
      badge VARCHAR(128),
      verified BOOLEAN DEFAULT FALSE,
      slash_commands TEXT DEFAULT '[]',
      permissions TEXT DEFAULT '[]',
      allowed_channels TEXT DEFAULT '[]',
      settings TEXT DEFAULT '{}',
      enabled BOOLEAN DEFAULT TRUE,
      installed_by VARCHAR(128) DEFAULT 'Admin',
      installed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE (hub_id, app_id)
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
      "TRUNCATE anticeil_community_hubs, anticeil_community_members, anticeil_colony_apps, anticeil_community_audit_log CASCADE"
    )

    :ok
  end

  test "apps can be installed, listed and uninstalled by managers" do
    owner = sign_up("apps-owner@example.com")
    outsider = sign_up("apps-outsider@example.com")
    hub_id = "hub_apps"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3)|,
      [
        hub_id,
        "Apps Hub",
        owner["id"]
      ]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["mem_apps_owner", hub_id, owner["id"]]
    )

    assert ColonyApps.get_apps(hub_id) == []

    assert {:error, 403, _} =
             ColonyApps.install_app(outsider["id"], hub_id, "weather", %{"name" => "Weather"})

    assert {:ok, %{success: true, app: app}} =
             ColonyApps.install_app(owner["id"], hub_id, "weather", %{
               "name" => "Weather Bot",
               "permissions" => ["Send Messages"],
               "slashCommands" => ["/cuaca"]
             })

    assert app["id"] == "weather"
    assert app["name"] == "Weather Bot"

    installed = ColonyApps.get_apps(hub_id)
    assert length(installed) == 1
    assert hd(installed)["permissions"] == ["Send Messages"]
    assert hd(installed)["slashCommands"] == ["/cuaca"]

    [[bot_count]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
        [hub_id, "bot_weather"]
      ).rows

    assert bot_count == 1

    kv_apps = AnticeilChatApi.Core.Kv.get("colony_apps_#{hub_id}", [])
    assert Enum.any?(kv_apps, &(&1["id"] == "weather"))

    assert {:ok, %{success: true, appId: "weather"}} =
             ColonyApps.uninstall_app(owner["id"], hub_id, "weather")

    assert ColonyApps.get_apps(hub_id) == []

    [[bot_after]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
        [hub_id, "bot_weather"]
      ).rows

    assert bot_after == 0

    kv_after = AnticeilChatApi.Core.Kv.get("colony_apps_#{hub_id}", [])
    assert kv_after == []
  end
end
