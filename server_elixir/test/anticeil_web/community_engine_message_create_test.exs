defmodule AnticeilWeb.CommunityEngineMessageCreateTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.{MessageCreate}
  alias Anticeil.Features.Community.Runtime.State

  setup do
    for table <- ["anticeil_community_channels", "anticeil_community_messages"] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      type VARCHAR DEFAULT 'text',
      is_private BOOLEAN DEFAULT FALSE,
      is_direct_message BOOLEAN DEFAULT FALSE,
      participants JSONB,
      permission_overwrites TEXT DEFAULT '[]',
      slowmode INT DEFAULT 0,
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
      super_reactions JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      reply_to TEXT
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      safety_settings JSONB,
      boosts_count INT DEFAULT 0,
      boost_tier INT DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
      communication_disabled_until TIMESTAMP WITH TIME ZONE,
      timeout_reason VARCHAR,
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_community_channels, anticeil_community_messages, anticeil_community_hubs, anticeil_community_members CASCADE"
    )

    State.put(:db_ready, true)
    :ok
  end

  test "creates a colony message and stores it in db and kv" do
    owner = sign_up("mc-owner@example.com")
    member = sign_up("mc-member@example.com")
    setup_colony("hub_mc", owner, member, "ch_mc")

    assert {:ok, message} =
             MessageCreate.create_message(member["id"], "ch_mc", %{"content" => "Halo colony"})

    assert message["content"] == "Halo colony"
    assert message["senderId"] == member["id"]
    assert message["channelId"] == "ch_mc"

    [[count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE id = $1", [
        message["id"]
      ]).rows

    assert count == 1

    stored = Anticeil.Core.Kv.get("colony_messages_kv", %{})
    assert length(stored["ch_mc"]) == 1

    assert {:error, 400, %{error: "AUTOMOD_EVERYONE_MENTION"}} =
             MessageCreate.create_message(member["id"], "ch_mc", %{"content" => "@everyone halo"})
  end

  test "validates empty, oversized and rapid messages" do
    owner = sign_up("mc-limit-owner@example.com")
    setup_colony("hub_mc_limit", owner, owner, "ch_mc_limit")

    assert {:error, 400, _} = MessageCreate.create_message(owner["id"], "ch_mc_limit", %{})

    assert {:error, 400, _} =
             MessageCreate.create_message(owner["id"], "ch_mc_limit", %{
               "content" => String.duplicate("a", 2001)
             })

    for index <- 1..5 do
      assert {:ok, _} =
               MessageCreate.create_message(owner["id"], "ch_mc_limit", %{
                 "content" => "pesan #{index}"
               })
    end

    assert {:error, 429, _} =
             MessageCreate.create_message(owner["id"], "ch_mc_limit", %{"content" => "pesan 6"})
  end

  test "non-friend dm messages are queued as message requests" do
    sender = sign_up("mc-dm-sender@example.com")
    peer = sign_up("mc-dm-peer@example.com")

    channel_id = "dm-#{peer["id"]}-#{sender["id"]}"

    assert {:queued, payload} =
             MessageCreate.create_message(sender["id"], channel_id, %{
               "content" => "Halo, kenalan yuk"
             })

    assert payload["queuedAsMessageRequest"] == true
    assert is_binary(payload["requestId"])

    requests = Anticeil.Features.Users.Permissions.FriendsKv.kv_get_message_requests()
    kv_has = Enum.any?(requests, &(&1["id"] == payload["requestId"]))

    db_has =
      case Anticeil.Core.Db.query(
             "SELECT COUNT(*) FROM anticeil_message_requests WHERE id = $1",
             [payload["requestId"]]
           ) do
        {:ok, [%{"count" => count} | _]} -> count > 0
        _ -> false
      end

    assert kv_has or db_has
  end

  test "member mentions produce a mention notification" do
    owner = sign_up("mc-mention-owner@example.com")
    member = sign_up("mc-mention-member@example.com")
    setup_colony("hub_mc_mention", owner, member, "ch_mc_mention")

    username =
      request(:get, "/v1/users/me", nil, member["token"]) |> json_body() |> Map.fetch!("username")

    assert {:ok, message} =
             MessageCreate.create_message(owner["id"], "ch_mc_mention", %{
               "content" => "@#{username} tolong cek"
             })

    assert message["content"] =~ username

    notifications = Anticeil.Core.Kv.get("community_notifications_#{member["id"]}", [])
    assert Enum.any?(notifications, &(&1["type"] == "mention"))
  end

  test "slowmode blocks rapid messages for members but not for owners" do
    owner = sign_up("mc-slow-owner@example.com")
    member = sign_up("mc-slow-member@example.com")
    setup_colony("hub_mc_slow", owner, member, "ch_mc_slow")

    Repo.query!("UPDATE anticeil_community_channels SET slowmode = 60 WHERE id = 'ch_mc_slow'")

    assert {:ok, _} =
             MessageCreate.create_message(member["id"], "ch_mc_slow", %{"content" => "pertama"})

    assert {:error, 429, %{error: "SLOWMODE_ACTIVE"}} =
             MessageCreate.create_message(member["id"], "ch_mc_slow", %{"content" => "kedua"})

    assert {:ok, _} =
             MessageCreate.create_message(owner["id"], "ch_mc_slow", %{"content" => "owner lolos"})
  end

  test "replays an identical client message id instead of duplicating" do
    owner = sign_up("mc-idem-owner@example.com")
    member = sign_up("mc-idem-member@example.com")
    setup_colony("hub_mc_idem", owner, member, "ch_mc_idem")

    body = %{"content" => "sekali saja", "clientMessageId" => "cmsg_test_1"}

    assert {:ok, first} = MessageCreate.create_message(member["id"], "ch_mc_idem", body)
    assert {:ok, second} = MessageCreate.create_message(member["id"], "ch_mc_idem", body)
    assert first["id"] == second["id"]

    [[count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE channel_id = 'ch_mc_idem'").rows

    assert count == 1
  end

  defp setup_colony(hub_id, owner, member, channel_id) do
    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      [hub_id, owner["id"], "Hub #{hub_id}"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      [channel_id, hub_id, "umum"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["mem_owner_#{hub_id}", hub_id, owner["id"]]
    )

    if member["id"] != owner["id"] do
      Repo.query!(
        ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
        ["mem_#{hub_id}_#{member["id"]}", hub_id, member["id"]]
      )
    end
  end
end
