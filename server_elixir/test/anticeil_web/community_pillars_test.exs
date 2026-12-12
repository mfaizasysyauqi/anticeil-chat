defmodule AnticeilChatApiWeb.CommunityPillarsTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_community_hubs CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      safety_settings JSONB,
      boosts_count INT DEFAULT 0,
      boost_tier INT DEFAULT 0,
      domain_verified BOOLEAN DEFAULT FALSE,
      domain_verification_token VARCHAR,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_members CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
      communication_disabled_until TIMESTAMP WITH TIME ZONE,
      timeout_reason VARCHAR,
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_bans CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_bans (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      reason VARCHAR,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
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
      "TRUNCATE anticeil_community_hubs, anticeil_community_members, anticeil_community_bans, anticeil_community_audit_log CASCADE"
    )

    :ok
  end

  test "account standing reflects bans" do
    session = sign_up("standing@example.com")

    clean = request(:get, "/v1/users/me/standing", nil, session["token"])
    assert clean.status == 200
    clean_body = json_body(clean)
    assert clean_body["level"] == "all_good"
    assert clean_body["activeBanCount"] == 0
    assert clean_body["twoFactorEnabled"] == false

    Repo.query!(
      ~s|INSERT INTO anticeil_community_bans (id, hub_id, user_id, reason) VALUES ($1, $2, $3, $4)|,
      ["ban_1", "hub_standing", session["id"], "Spam"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["hub_standing", session["id"], "Standing Hub"]
    )

    limited = request(:get, "/api/v1/users/me/standing", nil, session["token"])
    limited_body = json_body(limited)
    assert limited_body["level"] == "limited"
    assert limited_body["activeBanCount"] == 1
    assert hd(limited_body["incidents"])["colonyId"] == "hub_standing"
    assert hd(limited_body["incidents"])["colonyName"] == "Standing Hub"
  end

  test "authorized apps include and revoke the github connector" do
    session = sign_up("apps@example.com")

    empty = request(:get, "/v1/users/me/authorized-apps", nil, session["token"])
    assert empty.status == 200
    assert json_body(empty) == []

    AnticeilChatApi.Core.Kv.set("github_connector_#{session["id"]}", %{
      "accessToken" => "gho_test",
      "login" => "octocat",
      "connectedAt" => "2026-12-01T10:00:00.000Z"
    })

    listed = request(:get, "/v1/users/me/authorized-apps", nil, session["token"])
    apps = json_body(listed)
    assert length(apps) == 1
    assert hd(apps)["id"] == "oauth_github"
    assert hd(apps)["name"] == "GitHub OAuth Integration"
    assert hd(apps)["authorizedDate"] == "1 Des 2026"

    revoked = request(:delete, "/v1/users/me/authorized-apps/oauth_github", nil, session["token"])
    assert revoked.status == 200
    assert json_body(revoked)["success"] == true
    assert AnticeilChatApi.Core.Kv.get("github_connector_#{session["id"]}", :missing) == nil

    after_revoke = request(:get, "/v1/users/me/authorized-apps", nil, session["token"])
    assert json_body(after_revoke) == []
  end

  test "pause invites requires owner permission and persists state" do
    owner = sign_up("pause-owner@example.com")
    member = sign_up("pause-member@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["hub_pause", owner["id"], "Pause Hub"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
      ["mem_pause", "hub_pause", member["id"]]
    )

    initial = request(:get, "/v1/colony/colonies/hub_pause/pause-invites")
    assert initial.status == 200
    assert json_body(initial)["isPaused"] == false

    denied =
      request(
        :post,
        "/v1/colony/colonies/hub_pause/pause-invites",
        %{"isPaused" => true},
        member["token"]
      )

    assert denied.status == 403
    assert json_body(denied)["error"] == "MISSING_PERMISSIONS"

    paused =
      request(
        :post,
        "/v1/colony/colonies/hub_pause/pause-invites",
        %{"isPaused" => true, "pauseDuration" => "2 hours", "pauseDMs" => true},
        owner["token"]
      )

    assert paused.status == 200
    paused_body = json_body(paused)
    assert paused_body["isPaused"] == true
    assert paused_body["pauseDMs"] == true
    assert paused_body["pausedUntil"] != nil

    reread = request(:get, "/v1/colony/colonies/hub_pause/pause-invites")
    assert json_body(reread)["isPaused"] == true

    resumed =
      request(
        :post,
        "/v1/colony/colonies/hub_pause/pause-invites",
        %{"isPaused" => false},
        owner["token"]
      )

    assert json_body(resumed)["isPaused"] == false
  end

  test "domain verification accepts the account email domain" do
    owner = sign_up("domain-owner@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["hub_domain", owner["id"], "Domain Hub"]
    )

    invalid =
      request(
        :post,
        "/v1/colony/colonies/hub_domain/verify-domain",
        %{"domain" => "not-a-domain"},
        owner["token"]
      )

    assert invalid.status == 400

    mismatch =
      request(
        :post,
        "/v1/colony/colonies/hub_domain/verify-domain",
        %{"domain" => "other.com"},
        owner["token"]
      )

    assert mismatch.status == 400
    assert json_body(mismatch)["domainVerified"] == false

    verified =
      request(
        :post,
        "/v1/colony/colonies/hub_domain/verify-domain",
        %{"domain" => "example.com"},
        owner["token"]
      )

    assert verified.status == 200
    verified_body = json_body(verified)
    assert verified_body["success"] == true
    assert verified_body["verifiedVia"] == "org_admin_email"
    assert String.starts_with?(verified_body["token"], "anticeil-verify=")

    saved = AnticeilChatApi.Core.Kv.get("colony_domain_verified_hub_domain", nil)
    assert saved["domainVerified"] == true
  end

  test "member profile per colony is stored and updated" do
    session = sign_up("member-profile@example.com")

    default =
      request(:get, "/v1/colony/colonies/hub_profile/members/me/profile", nil, session["token"])

    assert default.status == 200
    assert json_body(default)["colonyId"] == "hub_profile"
    assert json_body(default)["nickname"] == ""

    updated =
      request(
        :put,
        "/v1/colonies/hub_profile/members/me/profile",
        %{"nickname" => "Atlas", "bio" => "Halo!"},
        session["token"]
      )

    assert updated.status == 200
    assert json_body(updated)["nickname"] == "Atlas"

    reread =
      request(:get, "/api/v1/colonies/hub_profile/members/me/profile", nil, session["token"])

    assert json_body(reread)["nickname"] == "Atlas"
    assert json_body(reread)["bio"] == "Halo!"
  end
end
