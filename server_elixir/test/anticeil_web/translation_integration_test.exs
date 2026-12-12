defmodule AnticeilChatApiWeb.TranslationIntegrationTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  setup do
    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      safety_settings JSONB,
      boosts_count INT DEFAULT 0,
      boost_tier INT DEFAULT 0,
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
    CREATE TABLE IF NOT EXISTS anticeil_community_roles (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR(64),
      permissions JSONB
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_audit_log (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      action VARCHAR,
      actor_name VARCHAR,
      target_name VARCHAR,
      details JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    AnticeilChatApi.Features.Community.Boost.Ledger.ensure_schema()

    Repo.query!(
      ~s|TRUNCATE anticeil_community_hubs, anticeil_community_members, anticeil_community_roles, anticeil_community_boosters, anticeil_community_audit_log CASCADE|
    )

    :ok
  end

  test "translation status for a free user" do
    session = sign_up("tr-status@example.com")

    response = request(:get, "/v1/chat/translate/status", nil, session["token"])
    assert response.status == 200
    body = json_body(response)

    assert body["plan"] == "free"
    assert body["manualQuotaLimit"] == 20
    assert body["manualUsedToday"] == 0
    assert body["manualRemaining"] == 20
    assert body["canAutoTranslateDm"] == false
    assert body["colonyBoostTier"] == 0
    assert body["canAutoTranslateColonyChannel"] == false
  end

  test "manual translation counts quota and skips untranslatable text" do
    session = sign_up("tr-manual@example.com")

    translated =
      request(
        :post,
        "/v1/chat/translate",
        %{"targetLang" => "en", "text" => "Halo dunia", "messageId" => "m1"},
        session["token"]
      )

    assert translated.status == 200
    body = json_body(translated)
    assert body["success"] == true
    assert body["targetLang"] == "en"
    assert body["quota"]["usedToday"] == 1
    assert [item] = body["translations"]
    assert item["id"] == "m1"
    assert item["provider"] == "fallback"

    skipped =
      request(
        :post,
        "/v1/chat/translate",
        %{"items" => [%{"id" => "m2", "text" => "https://example.com"}]},
        session["token"]
      )

    assert skipped.status == 200
    skipped_body = json_body(skipped)
    assert [skipped_item] = skipped_body["translations"]
    assert skipped_item["skipped"] == true
    assert skipped_item["provider"] == "skip"
    assert skipped_body["quota"]["usedToday"] == 1
  end

  test "missing text is rejected" do
    session = sign_up("tr-empty@example.com")

    response = request(:post, "/v1/chat/translate", %{}, session["token"])
    assert response.status == 400
    assert json_body(response)["error"] == "MISSING_TEXT"
  end

  test "free daily quota is enforced" do
    session = sign_up("tr-quota@example.com")
    today = Date.utc_today() |> Date.to_iso8601()

    AnticeilChatApi.Core.Kv.set("chat_tr_quota_#{session["id"]}", %{
      "dateKey" => today,
      "used" => 20
    })

    response =
      request(:post, "/v1/chat/translate", %{"text" => "Pesan baru"}, session["token"])

    assert response.status == 402
    body = json_body(response)
    assert body["error"] == "TRANSLATION_LIMIT_REACHED"
    assert body["limit"] == 20
  end

  test "auto-translate DM requires a paid plan" do
    session = sign_up("tr-auto@example.com")

    response =
      request(
        :post,
        "/v1/chat/translate",
        %{"mode" => "auto", "scope" => "dm", "text" => "Halo"},
        session["token"]
      )

    assert response.status == 403
    assert json_body(response)["error"] == "AUTO_TRANSLATE_REQUIRES_POLLEN"
  end

  test "auto-translate colony requires boost level 1" do
    session = sign_up("tr-colony@example.com")
    insert_hub("hub_auto_1", session["id"])

    response =
      request(
        :post,
        "/v1/chat/translate",
        %{
          "mode" => "auto",
          "scope" => "colony",
          "colonyId" => "hub_auto_1",
          "channelId" => "ch_1",
          "text" => "Halo"
        },
        session["token"]
      )

    assert response.status == 403
    assert json_body(response)["error"] == "AUTO_TRANSLATE_REQUIRES_COLONY_BOOST"
  end

  test "colony auto-translate toggle enforces ownership, boost and channel slots" do
    owner = sign_up("hub-owner@example.com")
    outsider = sign_up("hub-outsider@example.com")
    insert_hub("hub_toggle_1", owner["id"])

    no_boost =
      request(
        :post,
        "/v1/colony/colonies/hub_toggle_1/channels/ch_1/auto-translate",
        %{"enabled" => true},
        owner["token"]
      )

    assert no_boost.status == 403
    assert json_body(no_boost)["error"] == "AUTO_TRANSLATE_REQUIRES_COLONY_BOOST"

    insert_boosts("hub_toggle_1", owner["id"], 2)

    first =
      request(
        :post,
        "/v1/colony/colonies/hub_toggle_1/channels/ch_1/auto-translate",
        %{"enabled" => true},
        owner["token"]
      )

    assert first.status == 200
    assert json_body(first)["enabledChannels"] == ["ch_1"]

    second =
      request(
        :post,
        "/api/v1/colony/colonies/hub_toggle_1/channels/ch_2/auto-translate",
        %{"enabled" => true},
        owner["token"]
      )

    assert second.status == 200
    assert json_body(second)["enabledChannels"] == ["ch_1", "ch_2"]

    third =
      request(
        :post,
        "/v1/colony/colonies/hub_toggle_1/channels/ch_3/auto-translate",
        %{"enabled" => true},
        owner["token"]
      )

    assert third.status == 403
    assert json_body(third)["error"] == "COLONY_AUTO_TRANSLATE_SLOTS_FULL"

    denied =
      request(
        :post,
        "/v1/colony/colonies/hub_toggle_1/channels/ch_1/auto-translate",
        %{"enabled" => true},
        outsider["token"]
      )

    assert denied.status == 403
    assert json_body(denied)["error"] == "NOT_A_MEMBER"
  end

  test "moderation permission rejects plain members for manage_colony" do
    owner = sign_up("perm-owner@example.com")
    member = sign_up("perm-member@example.com")
    insert_hub("hub_perm_1", owner["id"])

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
      ["mem_1", "hub_perm_1", member["id"]]
    )

    response =
      request(
        :post,
        "/v1/colony/colonies/hub_perm_1/channels/ch_1/auto-translate",
        %{"enabled" => true},
        member["token"]
      )

    assert response.status == 403
    assert json_body(response)["error"] == "MISSING_PERMISSIONS"
  end

  defp insert_hub(hub_id, owner_id) do
    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET owner_id = $2|,
      [hub_id, owner_id, "Hub #{hub_id}"]
    )
  end

  defp insert_boosts(hub_id, user_id, count) do
    AnticeilChatApi.Features.Community.Boost.Ledger.ensure_schema()

    Repo.query!(
      """
      INSERT INTO anticeil_community_boosters (id, hub_id, user_id, boost_count, started_at, expires_at, status, source)
      VALUES ($1, $2, $3, $4, NOW(), NOW() + INTERVAL '1 month', 'active', 'manual')
      """,
      ["bst_#{hub_id}", hub_id, user_id, count]
    )
  end
end
