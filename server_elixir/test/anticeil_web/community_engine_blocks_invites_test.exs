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
          "anticeil_community_members",
          "anticeil_message_requests",
          "anticeil_community_channels",
          "anticeil_community_messages"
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
      role_label VARCHAR,
      UNIQUE (hub_id, user_id)
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_blocked_users, anticeil_friends, anticeil_friend_requests, anticeil_server_invitations, anticeil_community_hubs, anticeil_community_members CASCADE"
    )

    Repo.query!("""
    CREATE TABLE anticeil_message_requests (
      id VARCHAR(128) PRIMARY KEY,
      receiver_id VARCHAR(128) NOT NULL,
      sender_id VARCHAR(128) NOT NULL,
      sender_name VARCHAR(256) NOT NULL,
      sender_username VARCHAR(128),
      sender_avatar TEXT,
      initial_message TEXT NOT NULL,
      is_spam BOOLEAN DEFAULT FALSE,
      mutual_servers INT DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      name VARCHAR,
      category VARCHAR,
      hub_id VARCHAR,
      is_direct_message BOOLEAN DEFAULT FALSE,
      dm_user_id VARCHAR(128),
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
      attachments TEXT DEFAULT '[]',
      reactions TEXT DEFAULT '{}',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      reply_to TEXT
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_message_requests, anticeil_community_channels, anticeil_community_messages CASCADE"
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

  test "server invitations can be accepted and rejected" do
    owner = sign_up("sinv2-owner@example.com")
    invitee = sign_up("sinv2-invitee@example.com")
    stranger = sign_up("sinv2-stranger@example.com")
    hub_id = "hub_sinv2"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3)|,
      [
        hub_id,
        "Invitation Hub",
        owner["id"]
      ]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["sinv2_mem_owner", hub_id, owner["id"]]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_server_invitations (id, hub_id, inviter_id, invitee_id) VALUES ($1, $2, $3, $4)|,
      ["sinv_accept", hub_id, owner["id"], invitee["id"]]
    )

    assert {:error, 404, _} =
             BlocksInvites.accept_server_invitation(stranger["id"], "sinv_accept")

    assert {:ok, %{success: true, hub: hub}} =
             BlocksInvites.accept_server_invitation(invitee["id"], "sinv_accept")

    assert hub["id"] == hub_id

    [[member_count]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
        [hub_id, invitee["id"]]
      ).rows

    assert member_count == 1

    [[remaining]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_server_invitations WHERE id = $1", [
        "sinv_accept"
      ]).rows

    assert remaining == 0

    Repo.query!(
      ~s|INSERT INTO anticeil_server_invitations (id, hub_id, inviter_id, invitee_id) VALUES ($1, $2, $3, $4)|,
      ["sinv_reject", hub_id, owner["id"], invitee["id"]]
    )

    assert {:ok, %{success: true, id: "sinv_reject"}} =
             BlocksInvites.reject_server_invitation(invitee["id"], "sinv_reject")

    [[after_reject]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_server_invitations WHERE id = $1", [
        "sinv_reject"
      ]).rows

    assert after_reject == 0
  end

  test "message requests can be created, listed and accepted into a DM" do
    sender = sign_up("mreq-sender@example.com")
    receiver = sign_up("mreq-receiver@example.com")

    assert {:error, 400, _} =
             AnticeilChatApi.Features.Community.Engine.MessageRequests.create_message_request(
               sender["id"],
               %{}
             )

    assert {:ok, %{success: true, id: request_id}} =
             AnticeilChatApi.Features.Community.Engine.MessageRequests.create_message_request(
               sender["id"],
               %{"receiverId" => receiver["id"], "initialMessage" => "Halo, boleh kenalan?"}
             )

    assert {:ok, requests} =
             AnticeilChatApi.Features.Community.Engine.MessageRequests.get_message_requests(
               receiver["id"]
             )

    assert Enum.any?(requests, &(&1["id"] == request_id))
    assert hd(requests)["initialMessage"] == "Halo, boleh kenalan?"

    assert {:ok, accepted} =
             AnticeilChatApi.Features.Community.Engine.MessageRequests.accept_message_request(
               receiver["id"],
               request_id
             )

    assert accepted.success == true
    assert String.starts_with?(accepted.channel.id, "dm-")
    assert accepted.channel.dmUserId == sender["id"]

    [[dm_messages]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE content = $1", [
        "Halo, boleh kenalan?"
      ]).rows

    assert dm_messages == 1

    [[request_count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_message_requests WHERE id = $1", [request_id]).rows

    assert request_count == 0
  end
end
