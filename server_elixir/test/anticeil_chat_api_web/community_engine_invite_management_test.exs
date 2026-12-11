defmodule AnticeilChatApiWeb.CommunityEngineInviteManagementTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Boost.Ledger
  alias AnticeilChatApi.Features.Community.Engine.InviteManagement

  setup do
    for table <- [
          "anticeil_community_hubs",
          "anticeil_community_members",
          "anticeil_community_invites",
          "anticeil_community_bans"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      invite_code VARCHAR,
      custom_invite_vanity VARCHAR,
      boost_tier INT DEFAULT 0,
      is_public BOOLEAN DEFAULT TRUE,
      visibility VARCHAR DEFAULT 'public',
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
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
    CREATE TABLE anticeil_community_invites (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128) NOT NULL,
      code VARCHAR(64) UNIQUE NOT NULL,
      inviter_id VARCHAR(128),
      inviter_name VARCHAR(256),
      channel_id VARCHAR(128),
      max_uses INT DEFAULT 0,
      uses INT DEFAULT 0,
      expires_at TIMESTAMP WITH TIME ZONE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_bans (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128) NOT NULL,
      user_id VARCHAR(128) NOT NULL,
      reason TEXT DEFAULT '',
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
      "TRUNCATE anticeil_community_hubs, anticeil_community_members, anticeil_community_invites, anticeil_community_bans, anticeil_community_audit_log CASCADE"
    )

    Ledger.ensure_schema()
    :ok
  end

  test "invite codes resolve to colony previews" do
    owner = sign_up("inv-res-owner@example.com")
    member = sign_up("inv-res-member@example.com")
    banned = sign_up("inv-res-banned@example.com")
    hub_id = "hub_inv_res"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id, invite_code) VALUES ($1, $2, $3, $4)|,
      [hub_id, "Resolve Hub", owner["id"], "resolve1"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
      ["mem_res_member", hub_id, member["id"]]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_bans (id, hub_id, user_id) VALUES ($1, $2, $3)|,
      [
        "ban_res",
        hub_id,
        banned["id"]
      ]
    )

    assert {:ok, guest} = InviteManagement.resolve_invite("RESOLVE1", banned["id"])
    assert guest.valid == false
    assert guest.errorCode == "USER_BANNED"

    assert {:ok, preview} = InviteManagement.resolve_invite("resolve1")
    assert preview.valid == true
    assert preview.kind == "primary"
    assert preview.colony["id"] == hub_id
    assert preview.alreadyMember == false

    assert {:ok, member_preview} = InviteManagement.resolve_invite("resolve1", member["id"])
    assert member_preview.alreadyMember == true

    assert {:error, 404, %{errorCode: "INVITE_NOT_FOUND"}} =
             InviteManagement.resolve_invite("anticeil")

    assert {:error, 404, _} = InviteManagement.resolve_invite("tidakada")

    assert {:error, 400, %{errorCode: "INVALID_CODE"}} = InviteManagement.resolve_invite("  ")
  end

  test "invites can be created, listed, revoked and regenerated" do
    owner = sign_up("inv-owner@example.com")
    outsider = sign_up("inv-outsider@example.com")
    hub_id = "hub_inv_mgmt"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id, invite_code) VALUES ($1, $2, $3, $4)|,
      [hub_id, "Invite Hub", owner["id"], "primaryx"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["mem_inv_owner", hub_id, owner["id"]]
    )

    assert {:error, 403, _} =
             InviteManagement.create_invite(outsider["id"], hub_id, %{})

    assert {:error, 400, %{error: "INVALID_COLONY"}} =
             InviteManagement.create_invite(owner["id"], "anticeil", %{})

    assert {:ok, 201, invite} =
             InviteManagement.create_invite(owner["id"], hub_id, %{"maxUses" => 5})

    assert String.length(invite["code"]) == 8
    assert invite["maxUses"] == 5

    assert {:ok, [listed]} = InviteManagement.get_invites(owner["id"], hub_id)
    assert listed.id == invite["id"]
    assert listed.maxUses == 5

    assert {:error, 403, _} = InviteManagement.delete_invite(outsider["id"], hub_id, invite["id"])

    assert {:ok, %{success: true, code: code}} =
             InviteManagement.delete_invite(owner["id"], hub_id, invite["id"])

    assert code == invite["code"]
    assert {:ok, []} = InviteManagement.get_invites(owner["id"], hub_id)

    assert {:ok, %{success: true, inviteCode: new_code}} =
             InviteManagement.regenerate_primary_invite(owner["id"], hub_id)

    assert new_code != "primaryx"

    [[stored_code]] =
      Repo.query!("SELECT invite_code FROM anticeil_community_hubs WHERE id = $1", [hub_id]).rows

    assert stored_code == new_code
  end
end
