defmodule AnticeilWeb.CommunityEngineThreadsTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.{Threads}
  alias Anticeil.Features.Community.Runtime.State

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_community_channels CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      type VARCHAR DEFAULT 'text',
      is_private BOOLEAN DEFAULT FALSE,
      is_direct_message BOOLEAN DEFAULT FALSE,
      category VARCHAR,
      participants JSONB,
      permission_overwrites TEXT DEFAULT '[]',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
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

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_threads CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_threads (
      id VARCHAR(128) PRIMARY KEY,
      channel_id VARCHAR(128) NOT NULL,
      name VARCHAR(256) NOT NULL,
      creator_id VARCHAR(128) NOT NULL,
      creator_name VARCHAR(256) NOT NULL,
      creator_avatar TEXT,
      message_count INT DEFAULT 0,
      last_message_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_thread_messages CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_thread_messages (
      id VARCHAR(128) PRIMARY KEY,
      thread_id VARCHAR(128) NOT NULL,
      channel_id VARCHAR(128) NOT NULL,
      sender_id VARCHAR(128) NOT NULL,
      sender_name VARCHAR(256) NOT NULL,
      sender_avatar TEXT,
      sender_role VARCHAR(64) DEFAULT 'member',
      content TEXT NOT NULL,
      attachments TEXT DEFAULT '[]',
      reactions TEXT DEFAULT '{}',
      super_reactions TEXT DEFAULT '{}',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_community_channels, anticeil_community_hubs, anticeil_community_members, anticeil_community_threads, anticeil_community_thread_messages CASCADE"
    )

    State.put(:db_ready, true)
    :ok
  end

  test "threads are created, listed, read and messaged" do
    owner = sign_up("thread-owner2@example.com")
    outsider = sign_up("thread-outsider2@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3)|,
      ["hub_th", "Thread Hub", owner["id"]]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      ["ch_th", "hub_th", "diskusi"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["mem_th_owner", "hub_th", owner["id"]]
    )

    assert {:error, 403, _} = Threads.create_thread(outsider["id"], "ch_th", %{"name" => "Nope"})

    assert {:error, 400, _} = Threads.create_thread(owner["id"], "ch_th", %{})

    assert {:ok, thread} =
             Threads.create_thread(owner["id"], "ch_th", %{
               "name" => "Rencana Rilis",
               "creatorName" => "Owner",
               "initialMessage" => "Halo tim!"
             })

    assert thread["name"] == "Rencana Rilis"
    assert thread["messageCount"] == 1

    kv_threads = Anticeil.Core.Kv.get("colony_threads_ch_th", [])
    assert length(kv_threads) == 1
    assert hd(kv_threads)["id"] == thread["id"]

    assert {:ok, [listed]} = Threads.get_threads(owner["id"], "ch_th")
    assert listed["id"] == thread["id"]
    assert listed["name"] == "Rencana Rilis"

    assert {:ok, []} = Threads.get_threads(owner["id"], "ch_th", "tidak-ada")

    assert {:ok, [initial]} = Threads.get_thread_messages(owner["id"], thread["id"])
    assert initial["content"] == "Halo tim!"

    assert {:ok, sent} =
             Threads.send_thread_message(owner["id"], thread["id"], %{
               "channelId" => "ch_th",
               "content" => "Pesan lanjutan",
               "senderName" => "Owner"
             })

    assert sent["content"] == "Pesan lanjutan"

    assert {:ok, messages} = Threads.get_thread_messages(owner["id"], thread["id"])
    assert length(messages) == 2

    [[message_count]] =
      Repo.query!("SELECT message_count FROM anticeil_community_threads WHERE id = $1", [
        thread["id"]
      ]).rows

    assert message_count == 2

    kv_thread_msgs = Anticeil.Core.Kv.get("colony_thread_msgs_#{thread["id"]}", [])
    assert length(kv_thread_msgs) == 2

    assert {:error, 403, _} =
             Threads.send_thread_message(outsider["id"], thread["id"], %{"content" => "Halo"})
  end
end
