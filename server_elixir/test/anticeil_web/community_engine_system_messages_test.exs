defmodule AnticeilWeb.CommunityEngineSystemMessagesTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.Kv
  alias Anticeil.Features.Community.Engine.{KvParity, Schema, SystemMessages}
  alias Anticeil.Features.Community.Runtime.State

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_community_hubs CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      icon_url VARCHAR,
      invite_code VARCHAR,
      custom_invite_vanity VARCHAR,
      boost_tier INT DEFAULT 0,
      boosts_count INT DEFAULT 0,
      is_public BOOLEAN DEFAULT TRUE,
      default_channel_id VARCHAR,
      engagement_settings JSONB,
      safety_settings JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_channels CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      type VARCHAR DEFAULT 'text',
      is_direct_message BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_messages CASCADE")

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

    Repo.query!(
      "TRUNCATE anticeil_community_hubs, anticeil_community_channels, anticeil_community_messages CASCADE"
    )

    :ok
  end

  test "welcome, boost and tips system messages follow engagement settings" do
    Repo.query!(
      """
      INSERT INTO anticeil_community_hubs (id, name, engagement_settings)
      VALUES ($1, $2, $3::jsonb)
      """,
      [
        "hub_sysmsg",
        "Anticeil Test Colony",
        Jason.encode!(%{
          "sendWelcomeMessage" => true,
          "sendBoostMessage" => false,
          "sendSetupTips" => true,
          "systemChannelId" => "ch_sys"
        })
      ]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, type) VALUES ($1, $2, $3, 'text')|,
      ["ch_sys", "hub_sysmsg", "selamat-datang"]
    )

    welcome =
      SystemMessages.dispatch_colony_system_message(%{
        hubId: "hub_sysmsg",
        kind: "welcome",
        actorId: "user_1",
        actorName: "Alice",
        actorAvatar: "https://x/a.png"
      })

    assert welcome["channelId"] == "ch_sys"
    assert welcome["senderRole"] == "system"
    assert welcome["content"] =~ "Alice"
    assert welcome["content"] =~ "Anticeil Test Colony"
    assert hd(welcome["attachments"])["systemData"]["kind"] == "welcome"
    assert hd(welcome["attachments"])["systemData"]["targetUserId"] == "user_1"

    [[count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE id = $1", [
        welcome["id"]
      ]).rows

    assert count == 1

    stored = Kv.get("colony_messages_kv", %{})
    assert length(stored["ch_sys"]) == 1

    boost =
      SystemMessages.dispatch_colony_system_message(%{
        hubId: "hub_sysmsg",
        kind: "boost",
        actorName: "Bob",
        boostsCount: 3,
        boostTier: 1
      })

    assert boost == nil

    forced =
      SystemMessages.dispatch_colony_system_message(%{
        hubId: "hub_sysmsg",
        kind: "boost",
        actorName: "Bob",
        boostsCount: 3,
        boostTier: 1,
        force: true
      })

    assert forced["content"] =~ "3 Boost"
    assert forced["content"] =~ "Level 1"

    tips =
      SystemMessages.dispatch_colony_system_message(%{hubId: "hub_sysmsg", kind: "tips"})

    assert length(hd(tips["attachments"])["systemData"]["tips"]) == 4
  end

  test "kv hydration fills empty engine stores" do
    :persistent_term.erase({KvParity, :core_hydrated})
    State.put(:memory_hubs, [])
    State.put(:memory_messages, %{})

    Kv.set("colony_hubs_kv", [%{"id" => "hub_hydrate", "name" => "Hydrated"}])
    Kv.set("colony_messages_kv", %{"ch_hydrate" => [%{"id" => "msg_hydrate"}]})

    assert KvParity.hydrate_community_memory_from_kv() == :ok

    assert State.get(:memory_hubs) == [%{"id" => "hub_hydrate", "name" => "Hydrated"}]
    assert length(State.get(:memory_messages)["ch_hydrate"]) == 1

    KvParity.persist_core_store_kv("messages", %{"ch_x" => []})
    assert Kv.get("colony_messages_kv") == %{"ch_x" => []}
  end

  test "extended engine schema creates social and thread tables" do
    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    :persistent_term.erase({Schema, :extended_ready})
    :persistent_term.erase({Schema, :ready})

    Schema.ensure_extended_schema()

    {:ok, %{rows: rows}} =
      Repo.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")

    existing = rows |> Enum.map(&List.first/1) |> MapSet.new()

    for table <- [
          "anticeil_community_join_requests",
          "anticeil_community_threads",
          "anticeil_community_thread_messages",
          "anticeil_friends",
          "anticeil_friend_requests",
          "anticeil_server_invitations",
          "anticeil_message_requests",
          "anticeil_notifications",
          "anticeil_calendar_events"
        ] do
      assert MapSet.member?(existing, table), "expected #{table}"
    end

    {:ok, %{rows: columns}} =
      Repo.query(
        "SELECT column_name FROM information_schema.columns WHERE table_name = 'anticeil_community_members'"
      )

    column_names = Enum.map(columns, &List.first/1)
    assert "nickname" in column_names
    assert "communication_disabled_until" in column_names
  end

  test "core schema creates the base community tables" do
    Schema.ensure_core_schema()

    {:ok, %{rows: rows}} =
      Repo.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")

    existing = rows |> Enum.map(&List.first/1) |> MapSet.new()

    for table <- [
          "anticeil_community_channels",
          "anticeil_community_messages",
          "anticeil_community_hubs",
          "anticeil_community_members",
          "anticeil_community_roles",
          "anticeil_community_invites",
          "anticeil_community_bans",
          "anticeil_community_audit_log"
        ] do
      assert MapSet.member?(existing, table), "expected #{table}"
    end
  end
end
