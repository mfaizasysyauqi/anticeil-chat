defmodule AnticeilChatApiWeb.CommunityEngineSocialPrefsTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.SocialPrefs

  setup do
    for table <- [
          "anticeil_friends",
          "anticeil_friend_requests",
          "anticeil_community_hubs",
          "anticeil_community_members"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_friends (
      id VARCHAR(128) PRIMARY KEY,
      user_id VARCHAR(128) NOT NULL,
      friend_id VARCHAR(128) NOT NULL,
      friend_name VARCHAR(256) NOT NULL DEFAULT '',
      friend_username VARCHAR(128),
      friend_avatar TEXT,
      friend_email VARCHAR(256),
      status VARCHAR(32) DEFAULT 'accepted',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE (user_id, friend_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_friend_requests (
      id VARCHAR(128) PRIMARY KEY,
      sender_id VARCHAR(128),
      receiver_id VARCHAR(128),
      status VARCHAR(32) DEFAULT 'pending',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      name VARCHAR,
      initials VARCHAR,
      icon_url TEXT,
      icon_type VARCHAR DEFAULT 'code',
      owner_id VARCHAR(128)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32)
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_friends, anticeil_friend_requests, anticeil_community_hubs, anticeil_community_members CASCADE"
    )

    :ok
  end

  test "friend requests can be ignored and friendships removed" do
    user_a = sign_up("spref-a@example.com")
    user_b = sign_up("spref-b@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_friend_requests (id, sender_id, receiver_id) VALUES ($1, $2, $3)|,
      ["freq_ignore", user_b["id"], user_a["id"]]
    )

    assert {:ok, %{success: true, id: "freq_ignore"}} =
             SocialPrefs.ignore_friend_request(user_a["id"], "freq_ignore")

    [[request_count]] = Repo.query!("SELECT COUNT(*) FROM anticeil_friend_requests").rows
    assert request_count == 0

    for {index, {uid, fid}} <-
          Enum.with_index([{user_a["id"], user_b["id"]}, {user_b["id"], user_a["id"]}]) do
      Repo.query!(
        ~s|INSERT INTO anticeil_friends (id, user_id, friend_id) VALUES ($1, $2, $3)|,
        ["friend_del_#{index}", uid, fid]
      )
    end

    assert {:ok, %{success: true, friendId: friend_id}} =
             SocialPrefs.delete_friend(user_a["id"], user_b["id"])

    assert friend_id == user_b["id"]

    [[friend_count]] = Repo.query!("SELECT COUNT(*) FROM anticeil_friends").rows
    assert friend_count == 0
  end

  test "pinned friends are limited to three" do
    user = sign_up("pin-user@example.com")

    assert SocialPrefs.get_pinned_friends(user["id"]) == []

    for index <- 1..3 do
      assert {:ok, %{pinned: true}} = SocialPrefs.toggle_pin_friend(user["id"], "friend_#{index}")
    end

    assert SocialPrefs.get_pinned_friends(user["id"]) == ["friend_3", "friend_2", "friend_1"]

    assert {:error, 400, _} = SocialPrefs.toggle_pin_friend(user["id"], "friend_4")

    assert {:ok, %{pinned: false}} = SocialPrefs.toggle_pin_friend(user["id"], "friend_2")
    assert SocialPrefs.get_pinned_friends(user["id"]) == ["friend_3", "friend_1"]
  end

  test "chat preferences and lists are stored per user" do
    user = sign_up("chatprefs@example.com")

    assert {:ok, prefs} = SocialPrefs.get_chat_prefs(user["id"])
    assert prefs["archivedIds"] == []
    assert prefs["muted"] == %{}

    assert {:ok, %{prefs: archived}} =
             SocialPrefs.update_chat_prefs_action(user["id"], %{
               "targetId" => "ch_1",
               "action" => "archive"
             })

    assert archived["archivedIds"] == ["ch_1"]

    assert {:ok, %{prefs: muted}} =
             SocialPrefs.update_chat_prefs_action(user["id"], %{
               "targetId" => "ch_1",
               "action" => "mute",
               "duration" => "8h"
             })

    assert muted["muted"]["ch_1"]["label"] == "8h"
    assert is_integer(muted["muted"]["ch_1"]["until"])

    assert {:ok, %{prefs: unmuted}} =
             SocialPrefs.update_chat_prefs_action(user["id"], %{
               "targetId" => "ch_1",
               "action" => "unmute"
             })

    assert unmuted["muted"] == %{}

    assert {:error, 400, _} =
             SocialPrefs.update_chat_prefs_action(user["id"], %{
               "targetId" => "ch_1",
               "action" => "nope"
             })

    assert {:ok, %{list: list}} =
             SocialPrefs.create_chat_list(user["id"], %{
               "name" => "Tim",
               "itemIds" => ["a", "a", "b"]
             })

    assert list["itemIds"] == ["a", "b"]

    assert {:ok, %{prefs: updated}} =
             SocialPrefs.update_chat_list(user["id"], list["id"], %{"toggleItemId" => "c"})

    assert hd(updated["lists"])["itemIds"] == ["a", "b", "c"]

    assert {:ok, %{prefs: after_delete}} = SocialPrefs.delete_chat_list(user["id"], list["id"])
    assert after_delete["lists"] == []
  end

  test "mutual colonies are resolved from shared memberships" do
    user_a = sign_up("mutual-a@example.com")
    user_b = sign_up("mutual-b@example.com")
    user_c = sign_up("mutual-c@example.com")
    hub_id = "hub_mutual"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, initials) VALUES ($1, $2, $3)|,
      [
        hub_id,
        "Mutual Hub",
        "MU"
      ]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
      ["mutual_m1", hub_id, user_a["id"]]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
      ["mutual_m2", hub_id, user_b["id"]]
    )

    assert {:ok, [shared]} = SocialPrefs.get_mutual_colonies(user_a["id"], user_b["id"])
    assert shared["id"] == hub_id
    assert shared["membersCount"] == 2

    assert {:ok, []} = SocialPrefs.get_mutual_colonies(user_a["id"], user_c["id"])
  end
end
