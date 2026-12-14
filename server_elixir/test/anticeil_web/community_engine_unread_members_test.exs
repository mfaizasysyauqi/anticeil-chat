defmodule AnticeilWeb.CommunityEngineUnreadMembersTest do
  use AnticeilWeb.CommunityEngineCase

  alias Anticeil.Features.Community.Engine.{ChannelReads, Members, SocialPrefs, Unread}
  alias Anticeil.Features.Users.Permissions.FriendsKv

  test "unread counts aggregate channels, servers, friends and notifications" do
    user_a = sign_up("unread-a@example.com")
    user_b = sign_up("unread-b@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id) VALUES ($1, $2, $3)|,
      ["mem_unread_a", "hub_unread", user_a["id"]]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, status) VALUES ($1, $2, $3, $4, 'accepted')|,
      ["fr_unread", user_a["id"], user_b["id"], "Unread B"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      ["ch_unread", "hub_unread", "umum"]
    )

    dm_channel = "dm-#{user_a["id"]}-#{user_b["id"]}"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, is_direct_message, dm_user_id) VALUES ($1, $2, $3, TRUE, $4)|,
      [dm_channel, "anticeil", "dm", user_b["id"]]
    )

    for index <- 1..2 do
      Repo.query!(
        "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, content) VALUES ($1, $2, $3, $4)",
        ["msg_u#{index}", "ch_unread", user_b["id"], "halo #{index}"]
      )
    end

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, content) VALUES ($1, $2, $3, $4)",
      ["msg_dm", dm_channel, user_b["id"], "dm"]
    )

    {:ok, result} = Unread.get_unread_counts(user_a["id"])
    assert result.counts.channels["ch_unread"] == 2
    assert result.counts.servers["hub_unread"] == 2
    assert result.counts.friends[user_b["id"]] == 1
    assert result.counts.anticeil == 1
    assert result.counts.total == 3
    assert result.unreadCounts["ch_unread"] == 2

    Repo.query!(
      ~s|INSERT INTO anticeil_notifications (id, user_id, channel_id, actor_name, title, is_read) VALUES ($1, $2, $3, 'Tester', 'Notif channel', FALSE)|,
      ["notif_channel_unread", user_a["id"], "ch_unread"]
    )

    {:ok, _} = ChannelReads.mark_channel_read(user_a["id"], "ch_unread")

    assert Repo.query!(
             ~s|SELECT is_read FROM anticeil_notifications WHERE id = 'notif_channel_unread'|
           ).rows ==
             [[true]]

    {:ok, after_read} = Unread.get_unread_counts(user_a["id"])
    assert after_read.counts.channels["ch_unread"] == nil
    assert after_read.counts.anticeil == 1
    assert after_read.counts.total == 1

    Repo.query!(
      ~s|INSERT INTO anticeil_notifications (id, user_id, actor_name, title, is_read) VALUES ($1, $2, 'Tester', 'Notif lain', FALSE)|,
      ["notif_unrelated", user_a["id"]]
    )

    {:ok, with_unrelated} = Unread.get_unread_counts(user_a["id"])
    assert with_unrelated.counts.anticeil == 2
  end

  test "colony unread stops counting after the user leaves" do
    user_a = sign_up("leave-a@example.com")
    user_b = sign_up("leave-b@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      ["ch_left", "hub_left", "umum"]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, content) VALUES ($1, $2, $3, $4)",
      ["msg_left", "ch_left", user_b["id"], "halo"]
    )

    {:ok, without_membership} = Unread.get_unread_counts(user_a["id"])
    assert without_membership.counts.servers["hub_left"] == nil
    assert without_membership.counts.total == 0

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id) VALUES ($1, $2, $3)|,
      ["mem_left_a", "hub_left", user_a["id"]]
    )

    {:ok, with_membership} = Unread.get_unread_counts(user_a["id"])
    assert with_membership.counts.servers["hub_left"] == 1
    assert with_membership.counts.total == 1

    Repo.query!(
      "DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
      ["hub_left", user_a["id"]]
    )

    {:ok, after_leave} = Unread.get_unread_counts(user_a["id"])
    assert after_leave.counts.servers["hub_left"] == nil
    assert after_leave.counts.total == 0
  end

  test "dm unread stops counting after the friend is removed" do
    user_a = sign_up("dm-stale-a@example.com")
    user_b = sign_up("dm-stale-b@example.com")

    dm_channel =
      "dm-#{Enum.min([user_a["id"], user_b["id"]])}-#{Enum.max([user_a["id"], user_b["id"]])}"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, is_direct_message, dm_user_id) VALUES ($1, $2, $3, TRUE, $4)|,
      [dm_channel, "anticeil", "dm", user_b["id"]]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, content) VALUES ($1, $2, $3, $4)",
      ["msg_dm_stale", dm_channel, user_b["id"], "dm"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, status) VALUES ($1, $2, $3, $4, 'accepted')|,
      ["fr_dm_stale", user_a["id"], user_b["id"], "B"]
    )

    FriendsKv.kv_mark_dm_accepted(dm_channel)

    {:ok, with_friend} = Unread.get_unread_counts(user_a["id"])
    assert with_friend.counts.friends[user_b["id"]] == 1
    assert with_friend.counts.anticeil == 1

    {:ok, _} = SocialPrefs.delete_friend(user_a["id"], user_b["id"])

    {:ok, without_friend} = Unread.get_unread_counts(user_a["id"])
    assert without_friend.counts.friends[user_b["id"]] == nil
    assert without_friend.counts.channels[dm_channel] == nil
    assert without_friend.counts.anticeil == 0
  end

  test "dm unread resolves the peer from the channel id, never from the current user" do
    user_a = sign_up("dm-peer-a@example.com")
    user_b = sign_up("dm-peer-b@example.com")

    dm_channel = "dm-#{user_a["id"]}-#{user_b["id"]}"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, is_direct_message, dm_user_id) VALUES ($1, $2, $3, TRUE, $4)|,
      [dm_channel, "anticeil", "dm", user_a["id"]]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, content) VALUES ($1, $2, $3, $4)",
      ["msg_dm_peer", dm_channel, user_b["id"], "dm"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, status) VALUES ($1, $2, $3, $4, 'accepted')|,
      ["fr_dm_peer", user_a["id"], user_b["id"], "B"]
    )

    {:ok, result} = Unread.get_unread_counts(user_a["id"])
    assert result.counts.friends[user_b["id"]] == 1
    assert result.counts.friends[user_a["id"]] == nil
    assert result.counts.anticeil == 1
  end

  test "unread ignores messages whose channel row no longer exists" do
    user_a = sign_up("dm-gone-a@example.com")
    user_b = sign_up("dm-gone-b@example.com")

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, content) VALUES ($1, $2, $3, $4)",
      ["msg_orphan", "dm-ghost", user_b["id"], "hilang"]
    )

    {:ok, result} = Unread.get_unread_counts(user_a["id"])
    assert result.counts.channels["dm-ghost"] == nil
    assert result.counts.anticeil == 0
    assert result.counts.total == 0
  end

  test "unread notifications ignore left colonies, removed friends and deleted channels" do
    user_a = sign_up("notif-stale-a@example.com")
    user_b = sign_up("notif-stale-b@example.com")

    insert_notification = fn id, hub_id, channel_id, actor_id, type ->
      Repo.query!(
        """
        INSERT INTO anticeil_notifications
          (id, user_id, hub_id, channel_id, actor_id, actor_name, title, type, is_read)
        VALUES ($1, $2, $3, $4, $5, 'Tester', 'Judul', $6, FALSE)
        """,
        [id, user_a["id"], hub_id, channel_id, actor_id, type]
      )
    end

    insert_notification.("notif_left_hub", "hub_notif_left", nil, nil, "mention")

    {:ok, without_membership} = Unread.get_unread_counts(user_a["id"])
    assert without_membership.counts.anticeil == 0

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id) VALUES ($1, $2, $3)|,
      ["mem_notif_a", "hub_notif_left", user_a["id"]]
    )

    {:ok, with_membership} = Unread.get_unread_counts(user_a["id"])
    assert with_membership.counts.anticeil == 1

    Repo.query!(
      "DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
      ["hub_notif_left", user_a["id"]]
    )

    insert_notification.("notif_friend_activity", nil, nil, user_b["id"], "friend_online")

    {:ok, without_friend} = Unread.get_unread_counts(user_a["id"])
    assert without_friend.counts.anticeil == 0

    Repo.query!(
      ~s|INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, status) VALUES ($1, $2, $3, $4, 'accepted')|,
      ["fr_notif", user_a["id"], user_b["id"], "B"]
    )

    {:ok, with_friend} = Unread.get_unread_counts(user_a["id"])
    assert with_friend.counts.anticeil == 1

    insert_notification.("notif_deleted_channel", nil, "ch_deleted_notif", nil, "mention")

    {:ok, with_deleted_channel} = Unread.get_unread_counts(user_a["id"])
    assert with_deleted_channel.counts.anticeil == 1
  end

  test "platform members list joins project roles, boosters and subscriptions" do
    user_a = sign_up("members-a@example.com")
    user_b = sign_up("members-b@example.com")

    Repo.query!(~s|INSERT INTO project_role (id, name) VALUES ($1, $2)|, ["role_admin", "Admin"])

    Repo.query!(
      ~s|INSERT INTO project_member (id, "userId", "projectId", "projectRoleId") VALUES ($1, $2, $3, $4)|,
      ["pm_1", user_a["id"], "project_1", "role_admin"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_boosters (id, hub_id, user_id, boost_count, started_at, expires_at, status, source) VALUES ($1, $2, $3, 1, NOW(), NOW() + INTERVAL '1 month', 'active', 'manual')|,
      ["bst_member", "hub_boost_member", user_a["id"]]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_user_subscriptions (user_id, plan_id, status) VALUES ($1, $2, 'active')|,
      [user_b["id"], "nectar_boost"]
    )

    members = Members.get_members(nil, nil)

    member_a = Enum.find(members, &(&1["id"] == user_a["id"]))
    member_b = Enum.find(members, &(&1["id"] == user_b["id"]))

    assert member_a != nil
    assert member_b != nil
    assert member_a["role"] == "platform_admin"
    assert member_a["roleLabel"] == "Admin Platform"
    assert member_a["status"] == "online"
    assert member_a["isBooster"] == true
    assert member_b["subscriptionPlan"] == "nectar_boost"
    assert member_a["email"] == "members-a@example.com"

    with_project = Members.get_members(nil, "project_1")
    assert Enum.find(with_project, &(&1["id"] == user_a["id"]))["projectRole"] == "Admin"
  end
end
