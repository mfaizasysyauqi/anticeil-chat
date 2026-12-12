defmodule AnticeilWeb.CommunityEngineMessagesTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.{Channels, Messages}
  alias Anticeil.Features.Community.Runtime.State

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_community_channels CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      type VARCHAR DEFAULT 'text',
      platform_id VARCHAR(128),
      is_private BOOLEAN DEFAULT FALSE,
      is_direct_message BOOLEAN DEFAULT FALSE,
      permission_overwrites TEXT DEFAULT '[]',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_hubs CASCADE")

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      safety_settings JSONB,
      access_settings JSONB,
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
      ~s|ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS access_settings JSONB|
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS owner_id VARCHAR(128)|
    )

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
      super_reactions JSONB,
      is_pinned BOOLEAN DEFAULT FALSE,
      pinned_at TIMESTAMP WITH TIME ZONE,
      pinned_by VARCHAR,
      reply_to TEXT,
      crosspost_source TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    for table <- [
          "anticeil_dm_clears",
          "anticeil_message_hides",
          "anticeil_assignments",
          "anticeil_calendar_events"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_dm_clears (
      channel_id VARCHAR(255) NOT NULL,
      user_id VARCHAR(128) NOT NULL,
      cleared_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      PRIMARY KEY (channel_id, user_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_message_hides (
      message_id VARCHAR(128) NOT NULL,
      user_id VARCHAR(128) NOT NULL,
      hidden_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      PRIMARY KEY (message_id, user_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_assignments (
      id VARCHAR(128) PRIMARY KEY,
      channel_id VARCHAR(128)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_calendar_events (
      id VARCHAR(128) PRIMARY KEY,
      channel_id VARCHAR(128)
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_community_channels, anticeil_community_hubs, anticeil_community_members, anticeil_community_messages, anticeil_dm_clears, anticeil_message_hides, anticeil_assignments, anticeil_calendar_events CASCADE"
    )

    State.put(:db_ready, true)
    :ok
  end

  test "delete channel removes messages and channel for managers only" do
    owner = sign_up("del-owner@example.com")
    outsider = sign_up("del-outsider@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3)|,
      ["hub_del", "Delete Hub", owner["id"]]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      ["ch_del", "hub_del", "hapus"]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content) VALUES ($1, $2, $3, $4, $5)",
      ["msg_del", "ch_del", owner["id"], "Owner", "hapus saya"]
    )

    assert {:error, 403, _} = Channels.delete_channel(outsider["id"], "ch_del")

    assert {:ok, %{success: true, id: "ch_del"}} = Channels.delete_channel(owner["id"], "ch_del")

    [[channel_count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_channels WHERE id = $1", ["ch_del"]).rows

    assert channel_count == 0

    [[message_count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE channel_id = $1", [
        "ch_del"
      ]).rows

    assert message_count == 0
  end

  test "get messages returns rows, applies hides, before filter and dm clears" do
    owner = sign_up("msg-owner@example.com")
    member = sign_up("msg-member@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3)|,
      ["hub_msg", "Message Hub", owner["id"]]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      ["ch_msg", "hub_msg", "obrolan"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
      ["mem_msg", "hub_msg", member["id"]]
    )

    base = DateTime.utc_now() |> DateTime.add(-300, :second)

    for {id, index} <- Enum.with_index(["m1", "m2", "m3"]) do
      created_at = DateTime.add(base, index * 60, :second)

      Repo.query!(
        "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content, created_at) VALUES ($1, $2, $3, $4, $5, $6)",
        [id, "ch_msg", owner["id"], "Owner", "pesan #{id}", created_at]
      )
    end

    assert {:ok, messages} = Messages.get_messages(member["id"], "ch_msg")
    assert Enum.map(messages, & &1["id"]) == ["m1", "m2", "m3"]

    Repo.query!(
      ~s|INSERT INTO anticeil_message_hides (message_id, user_id) VALUES ($1, $2)|,
      ["m2", member["id"]]
    )

    assert {:ok, visible} = Messages.get_messages(member["id"], "ch_msg")
    assert Enum.map(visible, & &1["id"]) == ["m1", "m3"]

    before = DateTime.add(base, 90, :second) |> DateTime.to_iso8601()

    assert {:ok, older} =
             Messages.get_messages(member["id"], "ch_msg", %{}, %{"before" => before})

    assert Enum.map(older, & &1["id"]) == ["m1"]

    dm_channel = "dm-#{owner["id"]}"

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content, created_at) VALUES ($1, $2, $3, $4, $5, $6)",
      [
        "dm_old",
        dm_channel,
        owner["id"],
        "Owner",
        "lama",
        DateTime.add(DateTime.utc_now(), -600, :second)
      ]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content, created_at) VALUES ($1, $2, $3, $4, $5, $6)",
      ["dm_new", dm_channel, owner["id"], "Owner", "baru", DateTime.utc_now()]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_dm_clears (channel_id, user_id, cleared_at) VALUES ($1, $2, $3)|,
      [dm_channel, owner["id"], DateTime.add(DateTime.utc_now(), -60, :second)]
    )

    assert {:ok, dm_messages} = Messages.get_messages(owner["id"], dm_channel)
    assert Enum.map(dm_messages, & &1["id"]) == ["dm_new"]
  end

  test "age restricted hubs block ios clients unless allowed" do
    owner = sign_up("age-owner@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id, access_settings) VALUES ($1, $2, $3, $4::jsonb)|,
      ["hub_age", "Age Hub", owner["id"], Jason.encode!(%{"ageRestricted" => true})]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      ["ch_age", "hub_age", "umum"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["mem_age", "hub_age", owner["id"]]
    )

    headers = %{"x-anticeil-platform" => "ios"}

    assert {:error, 403, %{error: "AGE_RESTRICTED_IOS_BLOCKED"}} =
             Messages.get_messages(owner["id"], "ch_age", headers)

    Anticeil.Core.Kv.set("user_settings_kv_#{owner["id"]}", %{
      "permissions" => %{"allowAgeRestrictedIos" => true}
    })

    assert {:ok, _messages} = Messages.get_messages(owner["id"], "ch_age", headers)
  end
end
