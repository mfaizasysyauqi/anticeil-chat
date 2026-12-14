defmodule AnticeilWeb.CommunityEngineCase do
  use ExUnit.CaseTemplate

  alias Anticeil.Repo

  using do
    quote do
      use Anticeil.DbCase, async: false

      @moduletag :db

      alias Anticeil.Repo
    end
  end

  setup do
    for table <- [
          "anticeil_community_channels",
          "anticeil_community_messages",
          "anticeil_community_channel_reads",
          "project_member",
          "project_role"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Anticeil.Features.Billing.Tables.ensure_billing_tables()
    Anticeil.Features.Community.Boost.Ledger.ensure_schema()

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_notifications (
      id VARCHAR(128) PRIMARY KEY,
      user_id VARCHAR(128),
      actor_id VARCHAR(128),
      actor_name VARCHAR(256),
      actor_avatar TEXT,
      type VARCHAR(64) DEFAULT 'mention',
      title VARCHAR(256),
      summary TEXT DEFAULT '',
      channel_id VARCHAR(128),
      channel_name VARCHAR(128),
      hub_id VARCHAR(128),
      is_read BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      ~s|ALTER TABLE anticeil_notifications ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT FALSE|
    )

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      description TEXT,
      category VARCHAR,
      is_direct_message BOOLEAN DEFAULT FALSE,
      dm_user_id VARCHAR(128)
    )
    """)

    Repo.query!(
      "ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS dm_user_ids TEXT"
    )

    Repo.query!("""
    CREATE TABLE anticeil_community_messages (
      id VARCHAR(128) PRIMARY KEY,
      channel_id VARCHAR(128),
      sender_id VARCHAR(128),
      content TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_channel_reads (
      user_id VARCHAR(128) NOT NULL,
      channel_id VARCHAR(128) NOT NULL,
      last_read_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      PRIMARY KEY (user_id, channel_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE project_role (
      id VARCHAR(128) PRIMARY KEY,
      name VARCHAR
    )
    """)

    Repo.query!("""
    CREATE TABLE project_member (
      id VARCHAR(128) PRIMARY KEY,
      "userId" VARCHAR(128),
      "projectId" VARCHAR(128),
      "projectRoleId" VARCHAR(128)
    )
    """)

    Anticeil.Features.Community.Engine.Bootstrap.ensure_tables()

    Repo.query!(
      ~s|ALTER TABLE anticeil_friends ADD COLUMN IF NOT EXISTS status VARCHAR(32) DEFAULT 'accepted'|
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_friends ADD COLUMN IF NOT EXISTS friend_name VARCHAR(256) DEFAULT ''|
    )

    Repo.query!(
      "TRUNCATE anticeil_community_channels, anticeil_community_messages, anticeil_community_channel_reads, anticeil_notifications, anticeil_community_boosters, anticeil_user_subscriptions, anticeil_community_members, anticeil_friends, project_member, project_role CASCADE"
    )

    :ok
  end
end
