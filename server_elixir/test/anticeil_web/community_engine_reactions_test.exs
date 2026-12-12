defmodule AnticeilWeb.CommunityEngineReactionsTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.{ReactionsPins}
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
      reactions JSONB DEFAULT '{}',
      super_reactions JSONB DEFAULT '{}',
      is_pinned BOOLEAN DEFAULT FALSE,
      pinned_at TIMESTAMP WITH TIME ZONE,
      pinned_by VARCHAR,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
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

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_members ADD COLUMN IF NOT EXISTS communication_disabled_until TIMESTAMP WITH TIME ZONE|
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_members ADD COLUMN IF NOT EXISTS timeout_reason VARCHAR|
    )

    State.put(:db_ready, true)
    State.put(:memory_messages, %{})
    :ok
  end

  test "reactions toggle in db and notify the message owner" do
    owner = sign_up("react-owner@example.com")
    reactor = sign_up("react-reactor@example.com")
    setup_colony("hub_react", owner, "ch_react")
    add_member("hub_react", reactor)

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content) VALUES ($1, $2, $3, $4, $5)",
      ["msg_react", "ch_react", owner["id"], "Owner", "Pesan saya"]
    )

    assert {:ok, added} = ReactionsPins.toggle_reaction(reactor["id"], "msg_react", "👍")
    assert added.reactions["👍"] == [reactor["id"]]

    notifications = Anticeil.Core.Kv.get("community_notifications_#{owner["id"]}", [])
    assert Enum.any?(notifications, &(&1["type"] == "reaction"))

    assert {:ok, removed} = ReactionsPins.toggle_reaction(reactor["id"], "msg_react", "👍")
    assert removed.reactions == %{}

    assert {:error, 403, %{error: "SUPER_REACTION_REQUIRES_PAID"}} =
             ReactionsPins.toggle_reaction(reactor["id"], "msg_react", "🔥", true)
  end

  test "timed out members cannot react" do
    owner = sign_up("react-timeout-owner@example.com")
    member = sign_up("react-timeout-member@example.com")
    setup_colony("hub_react_to", owner, "ch_react_to")
    add_member("hub_react_to", member)

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content) VALUES ($1, $2, $3, $4, $5)",
      ["msg_react_to", "ch_react_to", owner["id"], "Owner", "Halo"]
    )

    Repo.query!(
      ~s|UPDATE anticeil_community_members SET communication_disabled_until = $1 WHERE hub_id = $2 AND user_id = $3|,
      [DateTime.add(DateTime.utc_now(), 1, :hour), "hub_react_to", member["id"]]
    )

    assert {:error, 403, %{error: "USER_TIMED_OUT"}} =
             ReactionsPins.toggle_reaction(member["id"], "msg_react_to", "👍")
  end

  test "pins require manage_messages and toggle correctly" do
    owner = sign_up("pin-owner@example.com")
    member = sign_up("pin-member@example.com")
    setup_colony("hub_pin", owner, "ch_pin")
    add_member("hub_pin", member)

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content) VALUES ($1, $2, $3, $4, $5)",
      ["msg_pin", "ch_pin", owner["id"], "Owner", "Pin saya"]
    )

    assert {:error, 403, _} =
             ReactionsPins.toggle_pin(member["id"], "msg_pin", "ch_pin", "Member")

    assert {:ok, pinned} = ReactionsPins.toggle_pin(owner["id"], "msg_pin", "ch_pin", "Owner")
    assert pinned["isPinned"] == true
    assert pinned["pinnedBy"] == "Owner"

    assert {:ok, pins} = ReactionsPins.get_pins(owner["id"], "ch_pin")
    assert length(pins) == 1
    assert hd(pins)["id"] == "msg_pin"

    assert {:ok, unpinned} = ReactionsPins.toggle_pin(owner["id"], "msg_pin", "ch_pin", "Owner")
    assert unpinned["isPinned"] == false

    assert {:ok, []} = ReactionsPins.get_pins(owner["id"], "ch_pin")

    assert {:error, 404, _} =
             ReactionsPins.toggle_pin(owner["id"], "msg_missing", "ch_pin", "Owner")
  end

  defp setup_colony(hub_id, owner, channel_id) do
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
  end

  defp add_member(hub_id, user) do
    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
      ["mem_#{hub_id}_#{user["id"]}", hub_id, user["id"]]
    )
  end
end
