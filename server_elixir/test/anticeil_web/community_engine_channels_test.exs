defmodule AnticeilWeb.CommunityEngineChannelsTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.{Bootstrap, Channels, Migrations}
  alias Anticeil.Features.Community.Runtime.State

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_community_hubs CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      name VARCHAR,
      owner_id VARCHAR(128),
      description TEXT,
      icon_type VARCHAR DEFAULT 'code',
      initials VARCHAR DEFAULT 'SV',
      invite_code VARCHAR,
      custom_invite_vanity VARCHAR,
      color VARCHAR DEFAULT 'bg-indigo-600',
      tags TEXT DEFAULT '[]',
      emojis TEXT DEFAULT '[]',
      platform_id VARCHAR(128),
      boosts_count INT DEFAULT 0,
      boost_tier INT DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_invites CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_invites (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      code VARCHAR,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_channels CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      description TEXT,
      category VARCHAR,
      platform_id VARCHAR(128),
      type VARCHAR DEFAULT 'text',
      is_private BOOLEAN DEFAULT FALSE,
      is_direct_message BOOLEAN DEFAULT FALSE,
      category_id VARCHAR(128),
      category_name VARCHAR(128),
      slowmode INT DEFAULT 0,
      content_visibility VARCHAR DEFAULT 'default',
      is_announcement BOOLEAN DEFAULT FALSE,
      default_auto_archive_duration INT DEFAULT 1440,
      user_limit INT DEFAULT 0,
      bitrate INT DEFAULT 64000,
      permission_overwrites TEXT DEFAULT '[]',
      avatar_url TEXT,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_audit_log (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      action VARCHAR,
      actor_name VARCHAR,
      target_name VARCHAR,
      details TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_notifications CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_notifications (
      id VARCHAR(128) PRIMARY KEY,
      user_id VARCHAR(128) NOT NULL,
      actor_id VARCHAR(128),
      actor_name VARCHAR(256) NOT NULL,
      actor_avatar TEXT,
      type VARCHAR(64) DEFAULT 'mention',
      title VARCHAR(256) NOT NULL,
      summary TEXT DEFAULT '',
      channel_id VARCHAR(128),
      channel_name VARCHAR(128),
      hub_id VARCHAR(128),
      hub_name VARCHAR(256),
      message_id VARCHAR(128),
      target_user_ids TEXT,
      is_read BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_community_hubs, anticeil_community_invites, anticeil_community_channels, anticeil_community_audit_log, anticeil_notifications CASCADE"
    )

    State.put(:db_ready, false)
    :ok
  end

  test "channel rows map types, overwrites and optional fields" do
    row = %{
      "id" => "ch_voice_1",
      "name" => "Obrolan",
      "hub_id" => "hub_1",
      "type" => "text",
      "is_private" => false,
      "permission_overwrites" =>
        Jason.encode!([%{"id" => "role_1", "allow" => ["VIEW_CHANNEL"]}]),
      "slowmode" => 5
    }

    formatted = Channels.format_channel_row(row)
    assert formatted["type"] == "voice"
    assert formatted["hubId"] == "hub_1"
    assert formatted["colonyId"] == "hub_1"
    assert formatted["slowmode"] == 5
    assert formatted["permissionOverwrites"] == [%{"id" => "role_1", "allow" => ["VIEW_CHANNEL"]}]
    assert formatted["defaultAutoArchiveDuration"] == 1440
    refute Map.has_key?(formatted, "avatar")

    override = Channels.format_channel_row(row, "forum")
    assert override["type"] == "forum"

    with_avatar =
      Channels.format_channel_row(%{
        "id" => "ch_2",
        "name" => "kanban-board",
        "type" => "text",
        "avatar_url" => "https://x/a.png",
        "user_limit" => "10",
        "bitrate" => "64000"
      })

    assert with_avatar["type"] == "kanban"
    assert with_avatar["avatar"] == "https://x/a.png"
    assert with_avatar["iconUrl"] == "https://x/a.png"
    assert with_avatar["userLimit"] == 10
    assert with_avatar["bitrate"] == 64000
  end

  test "migrations seed the anticeil hub, dedupe invite codes and seed channels" do
    Migrations.ensure_tables_migrations()

    Repo.query!("DROP INDEX IF EXISTS idx_community_hubs_invite_code_uniq")
    Repo.query!("DROP INDEX IF EXISTS idx_community_hubs_vanity_uniq")
    Repo.query!("DROP INDEX IF EXISTS idx_community_invites_code_uniq")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, invite_code, custom_invite_vanity) VALUES ($1, $2, $3, $4)|,
      ["hub_a", "Hub A", "dupcode", "vanitydup"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, invite_code, custom_invite_vanity) VALUES ($1, $2, $3, $4)|,
      ["hub_b", "Hub B", "dupcode", "vanitydup"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_invites (id, hub_id, code) VALUES ($1, $2, $3)|,
      ["inv_1", "hub_a", "ANTICEIL"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_invites (id, hub_id, code) VALUES ($1, $2, $3)|,
      ["inv_2", "hub_a", "dupcode"]
    )

    Migrations.ensure_tables_migrations()

    assert State.get(:db_ready) == true

    {:ok, %{rows: hub_rows}} =
      Repo.query(
        "SELECT id, invite_code, custom_invite_vanity FROM anticeil_community_hubs ORDER BY id"
      )

    anticeil = Enum.find(hub_rows, &(List.first(&1) == "anticeil"))
    assert anticeil != nil

    codes =
      hub_rows
      |> Enum.reject(&(List.first(&1) == "anticeil"))
      |> Enum.map(fn [_, code, vanity] ->
        {String.downcase(to_string(code)), String.downcase(to_string(vanity))}
      end)

    assert codes |> Enum.map(&elem(&1, 0)) |> Enum.uniq() |> length() == 2
    assert Enum.count(codes, fn {_code, vanity} -> vanity == "vanitydup" end) == 1

    {:ok, %{rows: invite_rows}} =
      Repo.query("SELECT code FROM anticeil_community_invites ORDER BY id")

    invite_codes = Enum.map(invite_rows, fn [code] -> String.downcase(to_string(code)) end)
    assert "anticeil" not in invite_codes
    assert length(Enum.uniq(invite_codes)) == length(invite_codes)

    {:ok, %{rows: channel_rows}} =
      Repo.query("SELECT hub_id, type FROM anticeil_community_channels")

    hub_a_types =
      channel_rows |> Enum.filter(&(List.first(&1) == "hub_a")) |> Enum.map(&List.last/1)

    assert "voice" in hub_a_types
    assert "forum" in hub_a_types
  end

  test "get channels seeds defaults, dedupes and clamps limits" do
    State.put(:db_ready, true)

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name) VALUES ($1, $2)|,
      ["hub_seed", "Seed Hub"]
    )

    channels = Channels.get_channels("hub_seed")
    assert Enum.any?(channels, &(&1["type"] == "text" and &1["name"] == "general"))
    assert Enum.any?(channels, &(&1["type"] == "voice"))

    [[count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_channels WHERE hub_id = $1", [
        "hub_seed"
      ]).rows

    assert count == 2

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, type) VALUES ($1, $2, $3, $4)|,
      ["dup_general", "hub_seed", "general", "text"]
    )

    deduped = Channels.get_channels("hub_seed")
    assert Enum.count(deduped, &(&1["name"] == "general")) == 1

    assert Channels.clamp_channel_user_limit("voice", 50) == 25
    assert Channels.clamp_channel_user_limit("stage", 200) == 100
    assert Channels.clamp_channel_user_limit("text", 50) == 50
    assert Channels.clamp_channel_user_limit("voice", 0) == 0
    assert Channels.clamp_channel_user_limit("voice", nil) == nil
  end

  test "create channel requires manage_colony and persists to DB and KV" do
    State.put(:db_ready, true)
    owner = sign_up("channel-owner@example.com")
    outsider = sign_up("channel-outsider@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3)|,
      ["hub_create", "Create Hub", owner["id"]]
    )

    assert {:error, 403, _} =
             Channels.create_channel(outsider["id"], %{"name" => "nope", "hubId" => "hub_create"})

    assert {:error, 400, %{message: "Channel name is required"}} =
             Channels.create_channel(owner["id"], %{"hubId" => "hub_create"})

    assert {:ok, channel} =
             Channels.create_channel(owner["id"], %{
               "name" => "My Channel!",
               "hubId" => "hub_create",
               "type" => "text",
               "userLimit" => 50
             })

    assert channel["name"] == "my-channel"
    assert channel["hubId"] == "hub_create"
    assert channel["userLimit"] == 50
    assert channel["isDirectMessage"] == false

    [[count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_channels WHERE id = $1", [
        channel["id"]
      ]).rows

    assert count == 1

    kv_channels = Anticeil.Core.Kv.get("colony_channels_kv", [])
    assert Enum.any?(kv_channels, &(&1["id"] == channel["id"]))
  end

  test "update channel mutates the row and clamps the user limit" do
    State.put(:db_ready, true)
    owner = sign_up("chan-up-owner@example.com")
    outsider = sign_up("chan-up-outsider@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3)|,
      ["hub_upd", "Update Hub", owner["id"]]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      ["ch_upd", "hub_upd", "lama"]
    )

    assert {:error, 403, _} =
             Channels.update_channel(outsider["id"], "ch_upd", %{"name" => "nope"})

    assert {:ok, updated} =
             Channels.update_channel(owner["id"], "ch_upd", %{
               "name" => "renamed",
               "type" => "voice",
               "userLimit" => 50,
               "slowmode" => 10,
               "avatar" => "https://example.com/a.png"
             })

    assert updated["name"] == "renamed"
    assert updated["userLimit"] == 25
    assert updated["slowmode"] == 10
    assert updated["avatar"] == "https://example.com/a.png"

    [[name, user_limit, avatar]] =
      Repo.query!(
        "SELECT name, user_limit, avatar_url FROM anticeil_community_channels WHERE id = $1",
        ["ch_upd"]
      ).rows

    assert name == "renamed"
    assert user_limit == 25
    assert avatar == "https://example.com/a.png"
  end

  test "channel permissions can be read and replaced per target" do
    State.put(:db_ready, true)
    owner = sign_up("chan-perm-owner@example.com")
    outsider = sign_up("chan-perm-outsider@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3)|,
      ["hub_perm", "Perm Hub", owner["id"]]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, permission_overwrites) VALUES ($1, $2, $3, $4)|,
      [
        "ch_perm",
        "hub_perm",
        "umum",
        Jason.encode!([%{"id" => "role_1", "allow" => ["VIEW_CHANNEL"]}])
      ]
    )

    assert {:ok, [overwrite]} = Channels.get_channel_permissions(owner["id"], "ch_perm")
    assert overwrite["id"] == "role_1"

    assert {:error, 403, _} = Channels.get_channel_permissions(outsider["id"], "ch_perm")

    assert {:ok, item} =
             Channels.update_channel_permission(owner["id"], "ch_perm", "role_2", %{
               "type" => "role",
               "allow" => ["SEND_MESSAGES"],
               "deny" => []
             })

    assert item["id"] == "role_2"
    assert item["allow"] == ["SEND_MESSAGES"]

    {:ok, stored} = Channels.get_channel_permissions(owner["id"], "ch_perm")
    assert length(stored) == 2

    {:ok, _replaced} =
      Channels.update_channel_permission(owner["id"], "ch_perm", "role_2", %{
        "allow" => ["MANAGE_MESSAGES"],
        "deny" => ["SEND_MESSAGES"]
      })

    {:ok, stored_after} = Channels.get_channel_permissions(owner["id"], "ch_perm")
    role_2 = Enum.find(stored_after, &(&1["id"] == "role_2"))
    assert role_2["allow"] == ["MANAGE_MESSAGES"]
    assert role_2["deny"] == ["SEND_MESSAGES"]
  end

  test "delete channel is limited to roles with manage_colony" do
    State.put(:db_ready, true)
    owner = sign_up("chan-del-owner@example.com")
    admin = sign_up("chan-del-admin@example.com")
    moderator = sign_up("chan-del-mod@example.com")
    member = sign_up("chan-del-member@example.com")

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32)
    )
    """)

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3)|,
      ["hub_del", "Delete Hub", owner["id"]]
    )

    for {user, role} <- [{admin, "admin"}, {moderator, "moderator"}, {member, "member"}] do
      Repo.query!(
        ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, $4)|,
        ["mem_del_#{role}", "hub_del", user["id"], role]
      )
    end

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      ["ch_del", "hub_del", "umum"]
    )

    assert {:error, 403, _} = Channels.delete_channel(member["id"], "ch_del")
    assert {:error, 403, _} = Channels.delete_channel(moderator["id"], "ch_del")
    assert channel_row_count("ch_del") == 1

    assert {:ok, _} = Channels.delete_channel(admin["id"], "ch_del")
    assert channel_row_count("ch_del") == 0
  end

  test "bootstrap marks the database ready" do
    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name) VALUES ($1, $2)|,
      ["hub_boot", "Boot Hub"]
    )

    assert Bootstrap.ensure_tables() == :ok
    assert State.get(:db_ready) == true
  end

  defp channel_row_count(channel_id) do
    Repo.query!("SELECT COUNT(*)::int FROM anticeil_community_channels WHERE id = $1", [
      channel_id
    ]).rows
    |> List.first()
    |> List.first()
  end
end
