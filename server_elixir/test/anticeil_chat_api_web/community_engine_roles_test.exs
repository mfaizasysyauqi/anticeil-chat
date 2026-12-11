defmodule AnticeilChatApiWeb.CommunityEngineRolesTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.Roles

  setup do
    for table <- [
          "anticeil_community_hubs",
          "anticeil_community_members",
          "anticeil_community_roles"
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
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_roles (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128) NOT NULL,
      name VARCHAR(128) NOT NULL,
      color VARCHAR(32) DEFAULT '#6366f1',
      permissions TEXT DEFAULT '[]',
      position INT DEFAULT 0,
      hoist BOOLEAN DEFAULT FALSE,
      mentionable BOOLEAN DEFAULT TRUE,
      icon TEXT,
      style VARCHAR(32) DEFAULT 'solid',
      requirements TEXT DEFAULT '{}',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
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
      "TRUNCATE anticeil_community_hubs, anticeil_community_members, anticeil_community_roles, anticeil_community_audit_log CASCADE"
    )

    :ok
  end

  test "default roles are returned when a hub has none" do
    roles = Roles.get_roles("hub_default")
    assert length(roles) == 4
    assert Enum.map(roles, & &1["name"]) == ["Owner", "Admin", "Moderator", "Member"]

    assert hd(roles)["permissions"] == [
             "ADMINISTRATOR",
             "MANAGE_CHANNELS",
             "KICK_MEMBERS",
             "BAN_MEMBERS"
           ]
  end

  test "roles are created, updated, listed and deleted by managers" do
    owner = sign_up("roles-owner@example.com")
    outsider = sign_up("roles-outsider@example.com")
    hub_id = "hub_roles_engine"
    insert_hub(hub_id, owner)

    assert {:error, 403, _} =
             Roles.create_role(outsider["id"], hub_id, %{"name" => "Nope"})

    assert {:error, 400, %{message: "Nama peran wajib diisi"}} =
             Roles.create_role(owner["id"], hub_id, %{})

    assert {:ok, 201, role} =
             Roles.create_role(owner["id"], hub_id, %{
               "name" => "Moderator",
               "color" => "#ff0000",
               "permissions" => ["KICK_MEMBERS"],
               "hoist" => true
             })

    assert role["name"] == "Moderator"
    assert role["permissions"] == ["KICK_MEMBERS"]
    assert role["hoist"] == true

    listed = Roles.get_roles(hub_id)
    assert Enum.any?(listed, &(&1["id"] == role["id"]))

    assert {:ok, updated} =
             Roles.update_role(owner["id"], hub_id, role["id"], %{
               "name" => "Super Mod",
               "permissions" => ["KICK_MEMBERS", "BAN_MEMBERS"],
               "mentionable" => false
             })

    assert updated["name"] == "Super Mod"
    assert updated["permissions"] == ["KICK_MEMBERS", "BAN_MEMBERS"]
    assert updated["mentionable"] == false

    [[db_name, db_mentionable]] =
      Repo.query!("SELECT name, mentionable FROM anticeil_community_roles WHERE id = $1", [
        role["id"]
      ]).rows

    assert db_name == "Super Mod"
    assert db_mentionable == false

    assert {:ok, %{success: true, id: role_id}} =
             Roles.delete_role(owner["id"], hub_id, role["id"])

    assert role_id == role["id"]

    [[count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_roles WHERE id = $1", [role["id"]]).rows

    assert count == 0

    kv_roles = AnticeilChatApi.Core.Kv.get("colony_roles_kv", %{})
    assert kv_roles[hub_id] == []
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
      ["mem_#{hub_id}", hub_id, owner["id"]]
    )
  end
end
