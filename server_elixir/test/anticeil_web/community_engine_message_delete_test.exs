defmodule AnticeilWeb.CommunityEngineMessageDeleteTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.{MessageDelete}
  alias Anticeil.Features.Community.Runtime.State

  setup do
    for table <- [
          "anticeil_community_channels",
          "anticeil_community_messages",
          "anticeil_dm_clears",
          "anticeil_message_hides"
        ] do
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
      reactions JSONB,
      super_reactions JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      reply_to TEXT
    )
    """)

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

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_audit_log (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      action VARCHAR,
      actor_id VARCHAR(128),
      actor_name VARCHAR,
      actor_avatar VARCHAR,
      target_id VARCHAR(128),
      target_name VARCHAR,
      details JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_community_channels, anticeil_community_messages, anticeil_dm_clears, anticeil_message_hides, anticeil_community_hubs, anticeil_community_members, anticeil_community_audit_log CASCADE"
    )

    State.put(:db_ready, true)
    State.put(:memory_messages, %{})
    :ok
  end

  test "deleting for everyone removes the row and memory entry" do
    owner = sign_up("md-owner@example.com")
    setup_colony("hub_md", owner, "ch_md")

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content) VALUES ($1, $2, $3, $4, $5)",
      ["msg_md", "ch_md", owner["id"], "Owner", "hapus saya"]
    )

    State.put(:memory_messages, %{
      "ch_md" => [%{"id" => "msg_md", "senderId" => owner["id"], "content" => "hapus saya"}]
    })

    assert {:ok, %{scope: "everyone"}} = MessageDelete.delete_message(owner["id"], "msg_md")

    [[count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE id = $1", ["msg_md"]).rows

    assert count == 0
    assert State.get(:memory_messages)["ch_md"] == []
  end

  test "deleting for me hides instead of removing" do
    owner = sign_up("md-me@example.com")
    setup_colony("hub_md_me", owner, "ch_md_me")

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content) VALUES ($1, $2, $3, $4, $5)",
      ["msg_me", "ch_md_me", owner["id"], "Owner", "sembunyikan"]
    )

    assert {:ok, %{scope: "me"}} = MessageDelete.delete_message(owner["id"], "msg_me", "me")

    [[count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE id = $1", ["msg_me"]).rows

    assert count == 1

    [[hide_count]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_message_hides WHERE message_id = $1 AND user_id = $2",
        [
          "msg_me",
          owner["id"]
        ]
      ).rows

    assert hide_count == 1
  end

  test "deleting someone else's message requires moderation permission" do
    owner = sign_up("md-mod-owner@example.com")
    member = sign_up("md-mod-member@example.com")
    setup_colony("hub_md_mod", owner, "ch_md_mod")
    add_member("hub_md_mod", member, "member")

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content) VALUES ($1, $2, $3, $4, $5)",
      ["msg_mod", "ch_md_mod", owner["id"], "Owner", "pesan owner"]
    )

    assert {:error, 403, _} = MessageDelete.delete_message(member["id"], "msg_mod")

    assert {:ok, %{scope: "everyone"}} = MessageDelete.delete_message(owner["id"], "msg_mod")

    assert {:error, 404, _} = MessageDelete.delete_message(owner["id"], "msg_missing")
  end

  test "dm history is cleared per user and permanently deleted when both clear" do
    user_a = sign_up("md-dm-a@example.com")
    user_b = sign_up("md-dm-b@example.com")
    channel_id = "dm-#{user_a["id"]}-#{user_b["id"]}"

    for {id, offset} <- [{"dm_m1", -120}, {"dm_m2", -60}] do
      Repo.query!(
        "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content, created_at) VALUES ($1, $2, $3, $4, $5, $6)",
        [
          id,
          channel_id,
          user_a["id"],
          "A",
          "pesan",
          DateTime.add(DateTime.utc_now(), offset, :second)
        ]
      )
    end

    assert {:ok, first} = MessageDelete.clear_dm_history(user_a["id"], channel_id, user_b["id"])
    assert first.permanentlyDeleted == false

    [[count_after_first]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE channel_id = $1", [
        channel_id
      ]).rows

    assert count_after_first == 2

    assert {:ok, second} = MessageDelete.clear_dm_history(user_b["id"], channel_id, user_a["id"])
    assert second.permanentlyDeleted == true

    [[count_after_second]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE channel_id = $1", [
        channel_id
      ]).rows

    assert count_after_second == 0

    assert {:error, 400, _} = MessageDelete.clear_dm_history(user_a["id"], "ch_not_dm")
  end

  test "clearing a dm for everyone purges messages, media and the channel" do
    user_a = sign_up("md-dm-all-a@example.com")
    user_b = sign_up("md-dm-all-b@example.com")
    channel_id = "dm-#{user_a["id"]}-#{user_b["id"]}"

    Repo.query!(
      "INSERT INTO anticeil_community_channels (id, hub_id, name, is_direct_message) VALUES ($1, 'anticeil', 'dm', TRUE)",
      [channel_id]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content) VALUES ($1, $2, $3, 'A', 'pesan')",
      ["dm_all_m1", channel_id, user_a["id"]]
    )

    Anticeil.Features.Media.Retention.State.ensure_media_retention_table()
    Repo.query!("DELETE FROM anticeil_media_objects")

    Repo.query!(
      "INSERT INTO anticeil_media_objects (s3_key, scope, owner_id, channel_id, message_id) VALUES ($1, 'personal', $2, $3, $4)",
      ["test/dm-all-media.png", user_a["id"], channel_id, "dm_all_m1"]
    )

    assert {:ok, result} =
             MessageDelete.clear_dm_history(user_a["id"], channel_id, user_b["id"], "everyone")

    assert result.forEveryone == true

    [[msg_count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE channel_id = $1", [
        channel_id
      ]).rows

    assert msg_count == 0

    [[ch_count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_channels WHERE id = $1", [
        channel_id
      ]).rows

    assert ch_count == 0

    [[media_count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_media_objects WHERE message_id = 'dm_all_m1'").rows

    assert media_count == 0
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

  defp add_member(hub_id, user, role) do
    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, $4)|,
      ["mem_#{hub_id}_#{user["id"]}", hub_id, user["id"], role]
    )
  end
end
