defmodule AnticeilChatApiWeb.CommunityEngineSocialTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.{Social, Users}

  setup do
    for table <- ["anticeil_friends", "anticeil_friend_requests", "anticeil_user_profiles"] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_friends (
      id VARCHAR(128) PRIMARY KEY,
      user_id VARCHAR(128) NOT NULL,
      friend_id VARCHAR(128) NOT NULL,
      friend_name VARCHAR(256) NOT NULL,
      friend_username VARCHAR(128),
      friend_avatar TEXT,
      friend_email VARCHAR(256),
      status VARCHAR(32) DEFAULT 'accepted',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE (user_id, friend_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_friend_requests (
      id VARCHAR(128) PRIMARY KEY,
      sender_id VARCHAR(128) NOT NULL,
      sender_name VARCHAR(256) NOT NULL,
      sender_username VARCHAR(128),
      sender_avatar TEXT,
      receiver_id VARCHAR(128) NOT NULL,
      receiver_name VARCHAR(256),
      note TEXT,
      status VARCHAR(32) DEFAULT 'pending',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_user_profiles (
      user_id VARCHAR(128) PRIMARY KEY,
      avatar_url TEXT,
      widgets JSONB DEFAULT '{}'::jsonb
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_friends, anticeil_friend_requests, anticeil_user_profiles CASCADE"
    )

    :ok
  end

  test "users can be searched and resolved by email or handle" do
    user = sign_up("social-alpha@example.com")

    assert {:ok, results} = Social.search_users("social-alpha")
    found = Enum.find(results, &(&1["id"] == user["id"]))
    assert found != nil
    assert found["email"] == "social-alpha@example.com"
    assert found["username"] == "socialalpha"
    assert found["status"] == "online"

    assert {:ok, []} = Social.search_users("   ")

    by_email = Social.find_db_user("social-alpha@example.com")
    assert by_email["id"] == user["id"]

    by_handle = Social.find_db_user("@social-alpha")
    assert by_handle["id"] == user["id"]

    assert Social.find_db_user("tidak-ada") == nil
  end

  test "friends list merges db rows and kv entries" do
    user_a = sign_up("friends-a@example.com")
    user_b = sign_up("friends-b@example.com")

    Repo.query!(
      """
      INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, friend_username, status)
      VALUES ($1, $2, $3, $4, $5, 'accepted')
      """,
      ["fr_db_1", user_a["id"], user_b["id"], "DB Friend", "dbfriend"]
    )

    AnticeilChatApi.Core.Kv.set("community_friends_#{user_a["id"]}", [
      %{"id" => "kv_friend_1", "name" => "KV Friend", "username" => "kvfriend"}
    ])

    assert {:ok, friends} = Social.get_friends(user_a["id"])
    ids = Enum.map(friends, & &1["id"])
    assert user_b["id"] in ids
    assert "kv_friend_1" in ids

    db_friend = Enum.find(friends, &(&1["id"] == user_b["id"]))
    assert db_friend["status"] == "online"
  end

  test "friend requests expose notes unless personalization is disabled" do
    receiver = sign_up("req-receiver@example.com")
    sender = sign_up("req-sender@example.com")

    Repo.query!(
      """
      INSERT INTO anticeil_friend_requests (id, sender_id, sender_name, sender_username, receiver_id, receiver_name, note)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      """,
      ["req_1", sender["id"], "Sender", "sender", receiver["id"], "Receiver", "Hai, kenalan yuk"]
    )

    assert {:ok, [incoming]} = Social.get_friend_requests(receiver["id"])
    assert incoming["direction"] == "incoming"
    assert incoming["note"] == "Hai, kenalan yuk"
    assert incoming["personalizedNoteHidden"] == false

    AnticeilChatApi.Core.Kv.set("user_settings_kv_#{receiver["id"]}", %{
      "privacy" => %{"useDataForPersonalization" => false}
    })

    assert {:ok, [hidden]} = Social.get_friend_requests(receiver["id"])
    assert hidden["note"] == nil
    assert hidden["personalizedNoteHidden"] == true
  end

  test "equivalent user ids include every account sharing an identity" do
    user = sign_up("equiv@example.com")

    [[identity_id]] =
      Repo.query!(~s|SELECT "identityId" FROM "user" WHERE id = $1|, [user["id"]]).rows

    Repo.query!(
      ~s|INSERT INTO "user" (id, status, "platformRole", "identityId") VALUES ($1, 'ACTIVE', 'MEMBER', $2)|,
      ["usr_second_equiv", identity_id]
    )

    ids = Users.resolve_equivalent_user_ids(user["id"])
    assert user["id"] in ids
    assert "usr_second_equiv" in ids
    assert identity_id in ids
  end
end
