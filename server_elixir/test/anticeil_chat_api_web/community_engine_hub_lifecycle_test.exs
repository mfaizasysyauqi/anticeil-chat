defmodule AnticeilChatApiWeb.CommunityEngineHubLifecycleTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Boost.Ledger
  alias AnticeilChatApi.Features.Community.Engine.HubLifecycle

  setup do
    for table <- [
          "anticeil_community_hubs",
          "anticeil_community_members",
          "anticeil_community_channels",
          "anticeil_community_messages",
          "anticeil_community_roles",
          "anticeil_community_invites",
          "anticeil_community_bans",
          "anticeil_colony_apps",
          "anticeil_assignments",
          "anticeil_calendar_events"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      description TEXT,
      invite_code VARCHAR,
      custom_invite_vanity VARCHAR,
      is_public BOOLEAN DEFAULT TRUE,
      visibility VARCHAR DEFAULT 'public',
      boosts_count INT DEFAULT 0,
      boost_tier INT DEFAULT 0,
      platform_id VARCHAR(128),
      safety_settings JSONB,
      engagement_settings TEXT,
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
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      type VARCHAR DEFAULT 'text',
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
      attachments JSONB,
      reactions JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      reply_to TEXT
    )
    """)

    for table <- [
          "anticeil_community_roles",
          "anticeil_community_invites",
          "anticeil_community_bans",
          "anticeil_colony_apps",
          "anticeil_assignments",
          "anticeil_calendar_events"
        ] do
      Repo.query!("CREATE TABLE #{table} (id VARCHAR(128) PRIMARY KEY, hub_id VARCHAR(128))")
    end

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
      "TRUNCATE anticeil_community_hubs, anticeil_community_members, anticeil_user_subscriptions, anticeil_community_channels, anticeil_community_messages, anticeil_community_roles, anticeil_community_invites, anticeil_community_bans, anticeil_colony_apps, anticeil_assignments, anticeil_calendar_events, anticeil_community_audit_log CASCADE"
    )

    AnticeilChatApi.Features.Billing.Tables.ensure_billing_tables()
    Ledger.ensure_schema()
    Repo.query!("TRUNCATE anticeil_user_subscriptions, anticeil_community_boosters CASCADE")
    :ok
  end

  test "members can leave but owners and anticeil cannot" do
    owner = sign_up("leave-owner@example.com")
    member = sign_up("leave-member@example.com")
    hub_id = "hub_leave"
    insert_hub(hub_id, owner)
    add_member(hub_id, member, "member")

    assert {:error, 400, _} = HubLifecycle.leave_hub(owner["id"], hub_id)
    assert {:error, 400, _} = HubLifecycle.leave_hub(member["id"], "anticeil")

    assert {:ok, %{success: true, hubId: hub_id}} = HubLifecycle.leave_hub(member["id"], hub_id)

    [[count]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
        [
          hub_id,
          member["id"]
        ]
      ).rows

    assert count == 0
  end

  test "boosting needs a slot and consumes it, admins are unlimited" do
    user = sign_up("boost-user@example.com")
    admin = sign_up("boost-admin@example.com")
    hub_id = "hub_boostlife"
    insert_hub(hub_id, user)

    assert {:error, 403, %{error: "NO_BOOST_SLOTS"}} = HubLifecycle.boost_hub(user["id"], hub_id)

    Repo.query!(
      ~s|INSERT INTO anticeil_user_subscriptions (user_id, plan_id, status, boost_slots) VALUES ($1, 'nectar_boost', 'active', 2)|,
      [user["id"]]
    )

    assert {:ok, result} = HubLifecycle.boost_hub(user["id"], hub_id)
    assert result.success == true
    assert result.boostsCount == 1
    assert result.remainingBoostSlots == 1

    [[slots]] =
      Repo.query!("SELECT boost_slots FROM anticeil_user_subscriptions WHERE user_id = $1", [
        user["id"]
      ]).rows

    assert slots == 1

    status = HubLifecycle.get_hub_boost_status(hub_id)
    assert status.hubId == hub_id
    assert status.boostsCount == 1

    previous = System.get_env("PLATFORM_ADMIN_EMAILS")
    System.put_env("PLATFORM_ADMIN_EMAILS", "boost-admin@example.com")

    on_exit(fn ->
      if previous,
        do: System.put_env("PLATFORM_ADMIN_EMAILS", previous),
        else: System.delete_env("PLATFORM_ADMIN_EMAILS")
    end)

    assert {:ok, admin_result} = HubLifecycle.boost_hub(admin["id"], hub_id)
    assert admin_result.remainingBoostSlots == 99
  end

  test "roles can be changed and members kicked by managers" do
    owner = sign_up("role-owner@example.com")
    member = sign_up("role-member@example.com")
    outsider = sign_up("role-outsider@example.com")
    hub_id = "hub_roles"
    insert_hub(hub_id, owner)
    add_member(hub_id, member, "member")

    assert {:error, 403, _} =
             HubLifecycle.update_member_role(outsider["id"], hub_id, member["id"], "admin")

    assert {:ok, %{success: true, role: "admin"}} =
             HubLifecycle.update_member_role(owner["id"], hub_id, member["id"], "admin")

    [[role]] =
      Repo.query!(
        "SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
        [
          hub_id,
          member["id"]
        ]
      ).rows

    assert role == "admin"

    assert {:ok, %{success: true}} = HubLifecycle.kick_member(owner["id"], hub_id, member["id"])

    [[count]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
        [
          hub_id,
          member["id"]
        ]
      ).rows

    assert count == 0
  end

  test "mass reset is gated to platform admins and the production switch" do
    user = sign_up("reset-user@example.com")

    assert {:error, 403, _} = HubLifecycle.reset_all_colonies(user["id"])

    previous = System.get_env("PLATFORM_ADMIN_EMAILS")
    System.put_env("PLATFORM_ADMIN_EMAILS", "reset-user@example.com")

    on_exit(fn ->
      if previous,
        do: System.put_env("PLATFORM_ADMIN_EMAILS", previous),
        else: System.delete_env("PLATFORM_ADMIN_EMAILS")
    end)

    assert {:error, 403, %{error: "RESET_DISABLED"}} = HubLifecycle.reset_all_colonies(user["id"])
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
      ["mem_owner_#{hub_id}", hub_id, owner["id"]]
    )
  end

  defp add_member(hub_id, user, role) do
    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, $4)|,
      ["mem_#{hub_id}_#{user["id"]}", hub_id, user["id"], role]
    )
  end
end
