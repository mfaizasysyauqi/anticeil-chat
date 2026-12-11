defmodule AnticeilChatApiWeb.CommunityEngineInsightsTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.{Insights, Users, WebhookDoc}

  setup do
    for table <- [
          "anticeil_community_hubs",
          "anticeil_community_channels",
          "anticeil_community_messages",
          "anticeil_user_profiles"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      type VARCHAR DEFAULT 'text',
      is_announcement BOOLEAN DEFAULT FALSE,
      is_direct_message BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_messages (
      id VARCHAR(128) PRIMARY KEY,
      channel_id VARCHAR(128),
      sender_id VARCHAR(128),
      sender_name VARCHAR,
      content TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_user_profiles (
      user_id VARCHAR(128) PRIMARY KEY,
      avatar_url TEXT,
      widgets JSONB DEFAULT '{}'::jsonb
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_community_hubs, anticeil_community_channels, anticeil_community_messages, anticeil_user_profiles, anticeil_community_members CASCADE"
    )

    :ok
  end

  test "colony insights aggregate members, messages and channels" do
    owner = sign_up("insight-owner@example.com")
    member_a = sign_up("insight-a@example.com")
    member_b = sign_up("insight-b@example.com")
    outsider = sign_up("insight-outsider@example.com")
    hub_id = "hub_insight"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3)|,
      [
        hub_id,
        "Insight Hub",
        owner["id"]
      ]
    )

    for {user, index} <- Enum.with_index([owner, member_a, member_b]) do
      Repo.query!(
        ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
        ["mem_ins_#{index}", hub_id, user["id"]]
      )
    end

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, type) VALUES ($1, $2, $3, 'text')|,
      ["ch_ins_1", hub_id, "umum"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, type, is_announcement) VALUES ($1, $2, $3, 'text', TRUE)|,
      ["ch_ins_2", hub_id, "pengumuman"]
    )

    for {sender, index} <- Enum.with_index([member_a["id"], member_a["id"], member_b["id"]]) do
      Repo.query!(
        "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content) VALUES ($1, $2, $3, $4, $5)",
        ["msg_ins_#{index}", "ch_ins_1", sender, "Sender", "pesan #{index}"]
      )
    end

    assert {:ok, insights} = Insights.get_insights(owner["id"], hub_id, 7)
    assert insights["timeRangeDays"] == 7
    assert insights["overview"]["totalMembers"] == 3
    assert insights["overview"]["communicators"] == 2
    assert insights["overview"]["memberRetention"] == "67%"
    assert insights["overview"]["engagementScore"] == 67
    assert length(insights["dailyActivity"]) == 7
    assert length(insights["hourlyDistribution"]) == 24
    assert is_binary(insights["peakHoursSummary"])

    top_channel = hd(insights["channelBreakdown"])
    assert top_channel["channelId"] == "ch_ins_1"
    assert top_channel["messageCount"] == 3
    assert top_channel["percent"] == 100

    assert {:error, 403, _} = Insights.get_insights(outsider["id"], hub_id, 7)
    assert {:error, 401, _} = Insights.get_insights(nil, "anticeil", 7)
  end

  test "user profile exposes cosmetic widgets and webhook docs list endpoints" do
    user = sign_up("profile-widget@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_user_profiles (user_id, avatar_url, widgets) VALUES ($1, $2, $3::jsonb)|,
      [
        user["id"],
        "https://cdn.example/a.png",
        Jason.encode!(%{"nameplate" => "gold", "displayNameStyle" => "gradient"})
      ]
    )

    profile = Users.get_profile(user["id"])
    assert profile["avatar"] == "https://cdn.example/a.png"
    assert profile["nameplate"] == "gold"
    assert profile["displayNameStyle"] == "gradient"
    assert profile["username"] != nil

    doc = WebhookDoc.document()
    assert doc["name"] =~ "Webhook"
    assert length(doc["endpoints"]) == 4
    assert doc["payloadExample"]["channel"] == "general"
  end
end
