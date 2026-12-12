defmodule AnticeilChatApiWeb.CommunityEngineDispatchTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.State

  setup do
    for table <- [
          "anticeil_community_channels",
          "anticeil_community_messages",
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
      category VARCHAR,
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
      crosspost_source TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      reply_to TEXT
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

    Repo.query!(
      "TRUNCATE anticeil_community_channels, anticeil_community_messages, anticeil_message_hides, anticeil_community_hubs, anticeil_community_members CASCADE"
    )

    State.put(:db_ready, true)
    :ok
  end

  test "engine routes dispatch over the dual HTTP prefixes" do
    owner = sign_up("dispatch-owner@example.com")
    hub_id = "hub_dispatch"
    channel_id = "ch_dispatch"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3)|,
      [
        hub_id,
        "Dispatch Hub",
        owner["id"]
      ]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      [
        channel_id,
        hub_id,
        "umum"
      ]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["mem_dispatch_owner", hub_id, owner["id"]]
    )

    gifs = request(:get, "/v1/gifs/trending")
    assert gifs.status == 200
    assert length(json_body(gifs)) > 0

    gifs_api = request(:get, "/api/v1/gifs/trending")
    assert gifs_api.status == 200

    channels = request(:get, "/v1/channels?hubId=#{hub_id}", nil, owner["token"])
    assert channels.status == 200
    assert Enum.any?(json_body(channels), &(&1["id"] == channel_id))

    created =
      request(
        :post,
        "/v1/channels/#{channel_id}/messages",
        %{"content" => "Halo dispatch"},
        owner["token"]
      )

    assert created.status == 200
    message = json_body(created)
    assert message["content"] == "Halo dispatch"

    listed = request(:get, "/v1/channels/#{channel_id}/messages", nil, owner["token"])
    assert listed.status == 200
    assert length(json_body(listed)) == 1

    reacted =
      request(:post, "/v1/messages/#{message["id"]}/reactions", %{"emoji" => "👍"}, owner["token"])

    assert reacted.status == 200
    assert json_body(reacted)["reactions"]["👍"] == [owner["id"]]

    unread = request(:get, "/v1/unread-counts", nil, owner["token"])
    assert unread.status == 200
    assert json_body(unread)["success"] == true

    search = request(:get, "/v1/users/search?q=dispatch-owner", nil, owner["token"])
    assert search.status == 200
    assert Enum.any?(json_body(search), &(&1["id"] == owner["id"]))

    deleted = request(:delete, "/v1/messages/#{message["id"]}", nil, owner["token"])
    assert deleted.status == 200
    assert json_body(deleted)["success"] == true

    shop = request(:get, "/v1/shop/items")
    assert shop.status == 200
    assert is_list(json_body(shop))

    quests = request(:get, "/v1/quests")
    assert quests.status == 200

    not_found = request(:get, "/v1/tidak/ada")
    assert not_found.status == 404
    assert json_body(not_found)["error"] == "NOT_FOUND"
  end
end
