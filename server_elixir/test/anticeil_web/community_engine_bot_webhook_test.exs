defmodule AnticeilWeb.CommunityEngineBotWebhookTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.{BotWebhook}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Webhooks

  setup do
    for table <- ["anticeil_community_channels", "anticeil_community_messages"] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      description TEXT,
      category VARCHAR,
      platform_id VARCHAR(128),
      is_private BOOLEAN DEFAULT FALSE,
      is_direct_message BOOLEAN DEFAULT FALSE,
      type VARCHAR DEFAULT 'text',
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
    State.put(:memory_messages, %{})
    State.put(:memory_channels, [])
    :ok
  end

  test "colony managers can post bot webhook messages" do
    owner = sign_up("bot-owner@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["hub_bot", owner["id"], "Bot Hub"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      ["ch_bot", "hub_bot", "general"]
    )

    unauthorized = BotWebhook.ingest(nil, %{}, %{"content" => "halo"}, %{})
    assert {:error, 401, %{error: "WEBHOOK_AUTH_REQUIRED"}} = unauthorized

    assert {:ok, 201, payload} =
             BotWebhook.ingest(
               owner["id"],
               %{},
               %{
                 "channelId" => "ch_bot",
                 "hubId" => "hub_bot",
                 "content" => "Halo dari bot",
                 "botName" => "Automation"
               },
               %{}
             )

    assert payload.success == true
    assert payload.channel.id == "ch_bot"
    assert payload.message["senderRole"] == "bot"
    assert payload.message["senderName"] == "Automation"
    assert payload.message["senderEmail"] == "automation@anticeil.internal"

    [[count]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE id = $1", [
        payload.message["id"]
      ]).rows

    assert count == 1

    empty =
      BotWebhook.ingest(owner["id"], %{}, %{"channelId" => "ch_bot", "hubId" => "hub_bot"}, %{})

    assert {:error, 400, %{success: false}} = empty
  end

  test "webhook tokens authorize ingestion and build embeds" do
    owner = sign_up("bot-token-owner@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["hub_bot_token", owner["id"], "Token Hub"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)|,
      ["ch_bot_token", "hub_bot_token", "general"]
    )

    webhook =
      Webhooks.create_colony_webhook(%{
        colonyId: "hub_bot_token",
        channelId: "ch_bot_token",
        name: "Hook Bot",
        userId: owner["id"],
        actorName: "Owner"
      })

    assert {:ok, 201, payload} =
             BotWebhook.ingest(
               nil,
               %{},
               %{
                 "webhookId" => webhook.id,
                 "token" => webhook.token,
                 "content" => "Pesan embed",
                 "embeds" => [%{"title" => "Judul", "description" => "Deskripsi"}]
               },
               %{}
             )

    assert payload.message["content"] =~ "**Judul**"
    assert payload.message["content"] =~ "Deskripsi"
    assert payload.message["channelId"] == "ch_bot_token"

    wrong_token =
      BotWebhook.ingest(
        nil,
        %{},
        %{"webhookId" => webhook.id, "token" => "tok_salah", "content" => "x"},
        %{}
      )

    assert {:error, 401, _} = wrong_token
  end

  test "bot webhooks auto-create a channel when the target does not exist" do
    owner = sign_up("bot-create-owner@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["hub_bot_create", owner["id"], "Create Hub"]
    )

    assert {:ok, 201, payload} =
             BotWebhook.ingest(
               owner["id"],
               %{},
               %{"hubId" => "hub_bot_create", "channel" => "alerts", "content" => "Peringatan!"},
               %{}
             )

    assert payload.channel.name == "alerts"

    [[count]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_community_channels WHERE hub_id = $1 AND name = $2",
        [
          "hub_bot_create",
          "alerts"
        ]
      ).rows

    assert count == 1
  end
end
