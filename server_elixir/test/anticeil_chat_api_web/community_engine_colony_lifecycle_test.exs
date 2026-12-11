defmodule AnticeilChatApiWeb.CommunityEngineColonyLifecycleTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.{ColonyApps, ColonyMembers, HubDelete}

  setup do
    for table <- [
          "anticeil_community_hubs",
          "anticeil_community_members",
          "anticeil_colony_apps",
          "anticeil_community_channels",
          "anticeil_community_messages",
          "anticeil_community_roles",
          "anticeil_community_invites",
          "anticeil_community_bans",
          "anticeil_assignments",
          "anticeil_calendar_events",
          "anticeil_user_profiles"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      installed_apps TEXT,
      platform_id VARCHAR(128),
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
      nickname VARCHAR,
      join_method VARCHAR,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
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
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_messages (
      id VARCHAR(128) PRIMARY KEY,
      channel_id VARCHAR(128),
      content TEXT
    )
    """)

    for table <- [
          "anticeil_community_roles",
          "anticeil_community_invites",
          "anticeil_community_bans"
        ] do
      Repo.query!("CREATE TABLE #{table} (id VARCHAR(128) PRIMARY KEY, hub_id VARCHAR(128))")
    end

    Repo.query!(
      "CREATE TABLE anticeil_assignments (id VARCHAR(128) PRIMARY KEY, hub_id VARCHAR(128))"
    )

    Repo.query!(
      "CREATE TABLE anticeil_calendar_events (id VARCHAR(128) PRIMARY KEY, hub_id VARCHAR(128))"
    )

    Repo.query!("""
    CREATE TABLE anticeil_user_profiles (
      user_id VARCHAR(128) PRIMARY KEY,
      avatar_url TEXT,
      widgets JSONB DEFAULT '{}'::jsonb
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
      "TRUNCATE anticeil_community_hubs, anticeil_community_members, anticeil_colony_apps, anticeil_community_channels, anticeil_community_messages, anticeil_community_roles, anticeil_community_invites, anticeil_community_bans, anticeil_assignments, anticeil_calendar_events, anticeil_user_profiles, anticeil_community_audit_log CASCADE"
    )

    :ok
  end

  test "app permissions can be updated" do
    owner = sign_up("perm-app-owner@example.com")
    hub_id = "hub_perm_app"
    insert_hub(hub_id, owner)

    {:ok, _} =
      ColonyApps.install_app(owner["id"], hub_id, "weather", %{"name" => "Weather"})

    assert {:ok, result} =
             ColonyApps.update_app_permissions(owner["id"], hub_id, "weather", %{
               "permissions" => ["X"],
               "enabled" => false,
               "settings" => %{"unit" => "c"}
             })

    assert result.permissions == ["X"]
    assert result.enabled == false

    [[permissions, enabled]] =
      Repo.query!(
        "SELECT permissions, enabled FROM anticeil_colony_apps WHERE hub_id = $1 AND app_id = $2",
        [
          hub_id,
          "weather"
        ]
      ).rows

    assert Jason.decode!(permissions) == ["X"]
    assert enabled == false

    kv_apps = AnticeilChatApi.Core.Kv.get("colony_apps_#{hub_id}", [])
    assert Enum.find(kv_apps, &(&1["id"] == "weather"))["enabled"] == false
  end

  test "hubs can only be deleted by their owner" do
    owner = sign_up("del-hub-owner@example.com")
    other = sign_up("del-hub-other@example.com")
    hub_id = "hub_del"
    insert_hub(hub_id, owner)

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      [
        "ch_del_hub",
        hub_id,
        "umum"
      ]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, content) VALUES ($1, $2, $3)",
      [
        "msg_del_hub",
        "ch_del_hub",
        "halo"
      ]
    )

    assert {:error, 403, _} = HubDelete.delete_hub(other["id"], hub_id)
    assert {:error, 403, _} = HubDelete.delete_hub(owner["id"], "anticeil")
    assert {:error, 404, _} = HubDelete.delete_hub(owner["id"], "hub_missing")

    assert {:ok, %{success: true, id: "hub_del"}} = HubDelete.delete_hub(owner["id"], hub_id)

    for {sql, params} <- [
          {"SELECT COUNT(*) FROM anticeil_community_hubs WHERE id = $1", [hub_id]},
          {"SELECT COUNT(*) FROM anticeil_community_channels WHERE hub_id = $1", [hub_id]},
          {"SELECT COUNT(*) FROM anticeil_community_members WHERE hub_id = $1", [hub_id]}
        ] do
      [[count]] = Repo.query!(sql, params).rows
      assert count == 0
    end

    [[message_count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE id = $1", [
        "msg_del_hub"
      ]).rows

    assert message_count == 0
  end

  test "colony members are enriched from profiles" do
    owner = sign_up("col-member-owner@example.com")
    hub_id = "hub_members"
    insert_hub(hub_id, owner)

    Repo.query!(
      ~s|INSERT INTO anticeil_user_profiles (user_id, avatar_url, widgets) VALUES ($1, $2, $3::jsonb)|,
      [owner["id"], "https://cdn.example/avatar.png", Jason.encode!(%{"nameplate" => "gold"})]
    )

    assert {:ok, []} = ColonyMembers.get_members("anticeil")

    {:ok, members} = ColonyMembers.get_members(hub_id, owner["id"])
    assert length(members) == 1
    member = hd(members)
    assert member["id"] == owner["id"]
    assert member["role"] == "owner"
    assert member["roleLabel"] == "Pemilik"
    assert member["avatar"] == "https://cdn.example/avatar.png"
    assert member["nameplate"] == "gold"
    assert member["status"] == "online"
    assert member["joinMethod"] == "Pembuat Colony"
  end

  defp insert_hub(hub_id, owner) do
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
      ["mem_#{hub_id}_owner", hub_id, owner["id"]]
    )
  end
end
