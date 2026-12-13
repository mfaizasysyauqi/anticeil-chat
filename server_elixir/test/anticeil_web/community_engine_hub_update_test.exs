defmodule AnticeilWeb.CommunityEngineHubUpdateTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.{HubUpdate}
  alias Anticeil.Features.Community.Runtime.State

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_community_hubs CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      description TEXT,
      color VARCHAR,
      icon_type VARCHAR,
      icon_url TEXT,
      server_banner_url TEXT,
      banner_url TEXT,
      custom_invite_vanity VARCHAR,
      invite_background_url TEXT,
      show_boost_progress_bar BOOLEAN DEFAULT FALSE,
      tags TEXT,
      emojis TEXT,
      stickers TEXT,
      sounds TEXT,
      boosts_count INT DEFAULT 0,
      boost_tier INT DEFAULT 0,
      onboarding TEXT,
      safety_settings TEXT,
      server_tag TEXT,
      access_settings TEXT,
      installed_ant_apps TEXT,
      engagement_settings TEXT,
      community_settings TEXT,
      integrations TEXT,
      is_public BOOLEAN DEFAULT TRUE,
      visibility VARCHAR DEFAULT 'public',
      tier VARCHAR DEFAULT 'free',
      sso_enabled BOOLEAN DEFAULT FALSE,
      sso_provider VARCHAR,
      allowed_email_domains TEXT,
      default_channel_id VARCHAR(128),
      domain_verification_token VARCHAR(256),
      domain_verified BOOLEAN DEFAULT FALSE,
      sso_enforced BOOLEAN DEFAULT FALSE,
      platform_id VARCHAR(128),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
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
      "TRUNCATE anticeil_community_hubs, anticeil_community_members, anticeil_community_audit_log CASCADE"
    )

    State.put(:memory_hubs, [])
    State.put(:db_ready, true)
    :ok
  end

  test "hub managers can update hub fields" do
    owner = sign_up("hub-upd-owner@example.com")
    outsider = sign_up("hub-upd-outsider@example.com")
    insert_hub("hub_upd", owner["id"])

    assert {:error, 403, _} =
             HubUpdate.update_hub(outsider["id"], "hub_upd", %{"name" => "Nope"})

    assert {:ok, updated} =
             HubUpdate.update_hub(owner["id"], "hub_upd", %{
               "name" => "Hub Baru",
               "description" => "Deskripsi baru",
               "tags" => ["gaming"]
             })

    assert updated["name"] == "Hub Baru"

    [[name, description]] =
      Repo.query!("SELECT name, description FROM anticeil_community_hubs WHERE id = $1", [
        "hub_upd"
      ]).rows

    assert name == "Hub Baru"
    assert description == "Deskripsi baru"

    [[audit_count]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_community_audit_log WHERE hub_id = $1 AND action = 'HUB_UPDATED'",
        ["hub_upd"]
      ).rows

    assert audit_count == 1
  end

  test "banner and vanity updates are gated by boost tier" do
    owner = sign_up("hub-gate-owner@example.com")
    insert_hub("hub_gate", owner["id"])

    assert {:error, 403, %{error: "BANNER_REQUIRES_BOOST_LV1"}} =
             HubUpdate.update_hub(owner["id"], "hub_gate", %{"bannerUrl" => "https://x/b.png"})

    Repo.query!(~s|UPDATE anticeil_community_hubs SET boost_tier = 1 WHERE id = $1|, ["hub_gate"])
    State.put(:memory_hubs, [])

    assert {:ok, _} =
             HubUpdate.update_hub(owner["id"], "hub_gate", %{"bannerUrl" => "https://x/b.png"})

    assert {:error, 403, %{error: "VANITY_REQUIRES_BOOST_LV3"}} =
             HubUpdate.update_hub(owner["id"], "hub_gate", %{"customInviteVanity" => "koleksi"})

    Repo.query!(~s|UPDATE anticeil_community_hubs SET boost_tier = 3 WHERE id = $1|, ["hub_gate"])

    assert {:ok, _} =
             HubUpdate.update_hub(owner["id"], "hub_gate", %{
               "customInviteVanity" => "Koleksi Saya"
             })

    [[vanity]] =
      Repo.query!("SELECT custom_invite_vanity FROM anticeil_community_hubs WHERE id = $1", [
        "hub_gate"
      ]).rows

    assert vanity == "koleksisaya"
  end

  test "royal tier requires an active royal subscription" do
    owner = sign_up("hub-royal-owner@example.com")
    insert_hub("hub_royal", owner["id"])

    assert {:error, 403, %{error: "ROYAL_SUBSCRIPTION_REQUIRED"}} =
             HubUpdate.update_hub(owner["id"], "hub_royal", %{"tier" => "royal"})
  end

  defp insert_hub(hub_id, owner_id) do
    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name, platform_id) VALUES ($1, $2, $3, $4)|,
      [hub_id, owner_id, "Hub #{hub_id}", nil]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["mem_#{hub_id}", hub_id, owner_id]
    )
  end
end
