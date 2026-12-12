defmodule AnticeilWeb.CommunityEngineJoinTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.{ColonyJoin}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Moderation.Captcha

  setup do
    for table <- [
          "anticeil_community_hubs",
          "anticeil_community_channels",
          "anticeil_community_members",
          "anticeil_community_invites",
          "anticeil_community_bans",
          "anticeil_community_messages"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      description TEXT,
      invite_code VARCHAR,
      custom_invite_vanity VARCHAR,
      is_public BOOLEAN DEFAULT TRUE,
      visibility VARCHAR DEFAULT 'public',
      boost_tier INT DEFAULT 0,
      boosts_count INT DEFAULT 0,
      tags TEXT DEFAULT '[]',
      emojis TEXT DEFAULT '[]',
      safety_settings JSONB,
      engagement_settings TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      type VARCHAR DEFAULT 'text',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
      role_label VARCHAR,
      platform_id VARCHAR(128),
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE (hub_id, user_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_invites (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128) NOT NULL,
      code VARCHAR(64) UNIQUE NOT NULL,
      inviter_name VARCHAR(256) DEFAULT 'Admin',
      max_uses INT DEFAULT 0,
      uses INT DEFAULT 0,
      expires_at TIMESTAMP WITH TIME ZONE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_bans (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128) NOT NULL,
      user_id VARCHAR(128) NOT NULL,
      user_name VARCHAR(256),
      reason TEXT DEFAULT '',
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
      "TRUNCATE anticeil_community_hubs, anticeil_community_channels, anticeil_community_members, anticeil_community_invites, anticeil_community_bans, anticeil_community_messages, anticeil_community_audit_log CASCADE"
    )

    State.put(:db_ready, true)
    :ok
  end

  test "captcha challenges are signed and verified" do
    challenge = Captcha.issue_join_captcha_challenge("hub_cap", "user_cap")
    assert challenge["provider"] == "anticeil_challenge"
    assert challenge["prompt"] =~ "Verifikasi Anti-Bot"

    [_, a, b] = Regex.run(~r/(\d+) \+ (\d+)/, challenge["prompt"])
    answer = Integer.to_string(String.to_integer(a) + String.to_integer(b))

    assert Captcha.verify_join_captcha_proof("hub_cap", "user_cap", %{
             "challengeToken" => challenge["challengeToken"],
             "challengeAnswer" => answer
           }) == true

    assert Captcha.verify_join_captcha_proof("hub_cap", "user_cap", %{
             "challengeToken" => challenge["challengeToken"],
             "challengeAnswer" => "999"
           }) == false

    assert Captcha.verify_join_captcha_proof("other_hub", "user_cap", %{
             "challengeToken" => challenge["challengeToken"],
             "challengeAnswer" => answer
           }) == false
  end

  test "joining by invite code and idempotent re-join" do
    owner = sign_up("join-owner@example.com")
    joiner = sign_up("join-member@example.com")
    hub_id = "hub_join"
    insert_hub(hub_id, owner, %{"invite_code" => "JOINCODE"})

    assert {:ok, result} = ColonyJoin.join_colony(joiner["id"], %{"inviteCode" => "joincode"})
    assert result.success == true
    assert result.alreadyMember == false
    assert result.colony["id"] == hub_id

    [[member_count]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
        [
          hub_id,
          joiner["id"]
        ]
      ).rows

    assert member_count == 1

    assert {:ok, again} = ColonyJoin.join_colony(joiner["id"], %{"colonyId" => hub_id})
    assert again.alreadyMember == true
  end

  test "join is rejected for unknown invites, private hubs and banned users" do
    owner = sign_up("join2-owner@example.com")
    joiner = sign_up("join2-member@example.com")
    hub_id = "hub_join2"
    insert_hub(hub_id, owner, %{"is_public" => false, "visibility" => "private"})

    assert {:error, 404, %{error: "INVITE_NOT_FOUND"}} =
             ColonyJoin.join_colony(joiner["id"], %{"inviteCode" => "NOPE"})

    assert {:error, 403, %{error: "INVITE_REQUIRED"}} =
             ColonyJoin.join_colony(joiner["id"], %{"colonyId" => hub_id})

    Repo.query!(
      ~s|INSERT INTO anticeil_community_bans (id, hub_id, user_id, reason) VALUES ($1, $2, $3, $4)|,
      ["ban_join", hub_id, joiner["id"], "Spam"]
    )

    Repo.query!(
      ~s|UPDATE anticeil_community_hubs SET is_public = TRUE, visibility = 'public' WHERE id = $1|,
      [
        hub_id
      ]
    )

    assert {:error, 403, %{error: "USER_BANNED"}} =
             ColonyJoin.join_colony(joiner["id"], %{"colonyId" => hub_id})
  end

  test "join velocity triggers captcha requirement" do
    owner = sign_up("raid-owner@example.com")
    hub_id = "hub_raid_#{System.unique_integer([:positive])}"

    insert_hub(hub_id, owner, %{
      "safety_settings" => Jason.encode!(%{"raidProtection" => %{"captchaOnJoin" => true}})
    })

    results =
      for index <- 1..4 do
        user = sign_up("raid-user-#{index}-#{System.unique_integer([:positive])}@example.com")
        ColonyJoin.join_colony(user["id"], %{"colonyId" => hub_id})
      end

    assert Enum.take(results, 2) |> Enum.all?(&match?({:ok, _}, &1))

    assert {:error, 403, %{error: "CAPTCHA_REQUIRED", challenge: challenge}} = Enum.at(results, 2)
    assert is_map(challenge)
  end

  defp insert_hub(hub_id, owner, attrs) do
    Repo.query!(
      """
      INSERT INTO anticeil_community_hubs (id, owner_id, name, invite_code, is_public, visibility, safety_settings)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      """,
      [
        hub_id,
        owner["id"],
        "Hub #{hub_id}",
        attrs["invite_code"],
        Map.get(attrs, "is_public", true),
        Map.get(attrs, "visibility", "public"),
        attrs["safety_settings"]
      ]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, type) VALUES ($1, $2, $3, 'text')|,
      ["ch_#{hub_id}", hub_id, "umum"]
    )
  end
end
