defmodule AnticeilChatApiWeb.CommunityEngineHubSettingsTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.HubSettings

  setup do
    for table <- [
          "anticeil_community_hubs",
          "anticeil_community_channels",
          "anticeil_community_messages"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      onboarding TEXT,
      safety_settings TEXT,
      server_tag TEXT,
      engagement_settings JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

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
    CREATE TABLE IF NOT EXISTS anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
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
      "TRUNCATE anticeil_community_hubs, anticeil_community_channels, anticeil_community_messages, anticeil_community_members, anticeil_community_audit_log CASCADE"
    )

    :ok
  end

  test "onboarding is stored, read and completed" do
    hub_id = "hub_onb"
    insert_hub(hub_id, sign_up("onb-owner@example.com"))

    assert HubSettings.get_onboarding(hub_id) == %{"enabled" => false}

    onboarding = %{"enabled" => true, "questions" => [%{"id" => "q1", "label" => "Nama?"}]}
    assert {:ok, %{success: true}} = HubSettings.update_onboarding("user_onb", hub_id, onboarding)
    assert HubSettings.get_onboarding(hub_id)["enabled"] == true
    assert length(HubSettings.get_onboarding(hub_id)["questions"]) == 1

    assert {:ok, %{success: true}} =
             HubSettings.complete_onboarding("user_onb", hub_id, %{
               "answers" => %{"q1" => "Anticeil"},
               "agreedRules" => true
             })

    completed = AnticeilChatApi.Core.Kv.get("colony_onboarded_#{hub_id}_user_onb")
    assert completed["answers"] == %{"q1" => "Anticeil"}
  end

  test "safety settings require manager and persist" do
    owner = sign_up("safety-owner@example.com")
    outsider = sign_up("safety-outsider@example.com")
    hub_id = "hub_sfty"
    insert_hub(hub_id, owner)

    assert HubSettings.get_safety(hub_id).autoMod.blockFlaggedWords == true

    assert {:error, 403, _} =
             HubSettings.update_safety(outsider["id"], hub_id, %{
               "autoMod" => %{"customBlocklist" => ["x"]}
             })

    assert {:ok, safety} =
             HubSettings.update_safety(owner["id"], hub_id, %{
               "autoMod" => %{"customBlocklist" => ["badword"], "blockSevereProfanity" => true}
             })

    assert safety.autoMod.customBlocklist == ["badword"]
    assert safety.autoMod.blockSevereProfanity == true

    reread = HubSettings.get_safety(hub_id)
    assert reread.autoMod.customBlocklist == ["badword"]
  end

  test "automod simulator evaluates content without side effects" do
    owner = sign_up("sim-owner@example.com")
    hub_id = "hub_sim"
    insert_hub(hub_id, owner)

    assert {:ok, blocked} =
             HubSettings.test_automod(owner["id"], hub_id, %{
               "content" => "@everyone halo",
               "senderRole" => "member"
             })

    assert blocked.allowed == false
    assert blocked.rule == "blockEveryoneMentions"

    assert {:ok, %{allowed: true}} =
             HubSettings.test_automod(owner["id"], hub_id, %{
               "content" => "halo biasa",
               "senderRole" => "member"
             })
  end

  test "server tag defaults, updates and rereads" do
    owner = sign_up("tag-owner@example.com")
    hub_id = "hub_tag"
    insert_hub(hub_id, owner)

    default = HubSettings.get_tag(hub_id)
    assert default["name"] == "ATLA"

    assert {:ok, %{success: true}} =
             HubSettings.update_tag(owner["id"], hub_id, %{
               "name" => "TEST",
               "badge" => "star",
               "color" => "#fff"
             })

    updated = HubSettings.get_tag(hub_id)
    assert updated["name"] == "TEST"
    assert updated["badge"] == "star"
  end

  test "engagement system message can be triggered for a hub" do
    owner = sign_up("eng-owner@example.com")
    hub_id = "hub_eng"
    insert_hub(hub_id, owner)

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, type) VALUES ($1, $2, $3, 'text')|,
      ["ch_eng", hub_id, "umum"]
    )

    assert {:ok, 201, %{success: true, message: message}} =
             HubSettings.test_engagement_system_message(owner["id"], hub_id, %{
               "kind" => "welcome"
             })

    assert message["senderRole"] == "system"
    assert message["channelId"] == "ch_eng"

    assert {:error, 404, _} =
             HubSettings.test_engagement_system_message(owner["id"], "hub_missing", %{})
  end

  defp insert_hub(hub_id, owner) do
    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      [hub_id, owner["id"], "Hub #{hub_id}"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["mem_#{hub_id}", hub_id, owner["id"]]
    )
  end
end
