defmodule AnticeilChatApiWeb.CommunityEngineBlocksInvitesTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.BlocksInvites

  setup do
    for table <- [
          "anticeil_blocked_users",
          "anticeil_friends",
          "anticeil_friend_requests",
          "anticeil_server_invitations",
          "anticeil_community_hubs",
          "anticeil_community_members"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_blocked_users (
      id VARCHAR(128) PRIMARY KEY,
      user_id VARCHAR(128) NOT NULL,
      blocked_user_id VARCHAR(128) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE (user_id, blocked_user_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_friends (
      id VARCHAR(128) PRIMARY KEY,
      user_id VARCHAR(128) NOT NULL,
      friend_id VARCHAR(128) NOT NULL,
      friend_name VARCHAR(256) DEFAULT '',
      UNIQUE (user_id, friend_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_friend_requests (
      id VARCHAR(128) PRIMARY KEY,
      sender_id VARCHAR(128),
      receiver_id VARCHAR(128)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_server_invitations (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128) NOT NULL,
      inviter_id VARCHAR(128) NOT NULL,
      invitee_id VARCHAR(128) NOT NULL,
      status VARCHAR(32) DEFAULT 'pending',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE (hub_id, invitee_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      name VARCHAR,
      description TEXT,
      icon_url TEXT,
      owner_id VARCHAR(128)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
      UNIQUE (hub_id, user_id)
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_blocked_users, anticeil_friends, anticeil_friend_requests, anticeil_server_invitations, anticeil_community_hubs, anticeil_community_members CASCADE"
    )

    :ok
  end

  test "blocking unfriends and can be undone" do
    user_a = sign_up("block-a@example.com")
    user_b = sign_up("block-b@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_friends (id, user_id, friend_id) VALUES ($1, $2, $3)|,
      ["block_fr", user_a["id"], user_b["id"]]
    )

    assert {:error, 400, _} = BlocksInvites.block_user(user_a["id"], nil)
    assert {:error, 400, _} = BlocksInvites.block_user(user_a["id"], user_a["id"])

    assert {:ok, %{success: true, targetUserId: target}} =
             BlocksInvites.block_user(user_a["id"], user_b["id"])

    assert target == user_b["id"]

    assert {:ok, [blocked]} = BlocksInvites.get_blocked_users(user_a["id"])
    assert blocked["id"] == user_b["id"]

    [[friends]] = Repo.query!("SELECT COUNT(*) FROM anticeil_friends").rows
    assert friends == 0

    assert {:ok, %{success: true}} = BlocksInvites.unblock_user(user_a["id"], user_b["id"])
    assert {:ok, []} = BlocksInvites.get_blocked_users(user_a["id"])
  end

  test "server invitations are sent once and readable by the invitee" do
    owner = sign_up("sinv-owner@example.com")
    invitee = sign_up("sinv-invitee@example.com")
    outsider = sign_up("sinv-outsider@example.com")
    hub_id = "hub_sinv"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3)|,
      [
        hub_id,
        "Invite Hub",
        owner["id"]
      ]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["sinv_mem_owner", hub_id, owner["id"]]
    )

    assert {:error, 403, _} =
             BlocksInvites.invite_user_to_hub(outsider["id"], hub_id, %{
               "targetUserId" => invitee["id"]
             })

    assert {:error, 400, _} = BlocksInvites.invite_user_to_hub(owner["id"], hub_id, %{})

    assert {:error, 404, _} =
             BlocksInvites.invite_user_to_hub(owner["id"], hub_id, %{
               "targetUserId" => "user_tidak_ada"
             })

    assert {:ok, %{success: true, user: invited}} =
             BlocksInvites.invite_user_to_hub(owner["id"], hub_id, %{
               "targetUserId" => invitee["id"]
             })

    assert invited["id"] == invitee["id"]

    assert {:ok, invitations} = BlocksInvites.get_server_invitations(invitee["id"])
    assert length(invitations) == 1
    assert hd(invitations)["serverId"] == hub_id
    assert hd(invitations)["serverName"] == "Invite Hub"

    assert {:ok, %{alreadyInvited: true}} =
             BlocksInvites.invite_user_to_hub(owner["id"], hub_id, %{
               "targetUserId" => invitee["id"]
             })

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
      ["sinv_mem_member", hub_id, outsider["id"]]
    )

    assert {:ok, %{alreadyMember: true}} =
             BlocksInvites.invite_user_to_hub(owner["id"], hub_id, %{
               "targetUserId" => outsider["id"]
             })
  end
end
