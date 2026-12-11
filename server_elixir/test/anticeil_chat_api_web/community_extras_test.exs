defmodule AnticeilChatApiWeb.CommunityExtrasTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Billing.Dew

  setup do
    for table <- [
          "anticeil_community_channels",
          "anticeil_community_hubs",
          "anticeil_community_members",
          "anticeil_community_audit_log"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      icon_url VARCHAR,
      is_public BOOLEAN DEFAULT TRUE,
      safety_settings JSONB,
      boosts_count INT DEFAULT 0,
      boost_tier INT DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_channels (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR,
      is_private BOOLEAN DEFAULT FALSE,
      category VARCHAR,
      participants JSONB,
      permission_overwrites JSONB
    )
    """)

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

    Repo.query!("""
    CREATE TABLE anticeil_community_audit_log (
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
      "TRUNCATE anticeil_community_channels, anticeil_community_hubs, anticeil_community_members, anticeil_community_audit_log CASCADE"
    )

    :ok
  end

  test "slash commands validate format, colony context and permissions" do
    owner = sign_up("cmd-owner@example.com")
    target = sign_up("cmd-target@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["hub_cmd", owner["id"], "Command Hub"]
    )

    invalid =
      request(:post, "/v1/community/slash-command", %{"command" => "warn"}, owner["token"])

    assert invalid.status == 400

    unknown =
      request(:post, "/v1/community/slash-command", %{"command" => "/nope"}, owner["token"])

    assert unknown.status == 404
    assert json_body(unknown)["error"] == "UNKNOWN_COMMAND"

    no_colony =
      request(
        :post,
        "/v1/community/slash-command",
        %{"command" => "/warn target alasan"},
        owner["token"]
      )

    assert no_colony.status == 403

    warned =
      request(
        :post,
        "/v1/community/slash-command",
        %{
          "command" => "/warn @target spam",
          "colonyId" => "hub_cmd",
          "targetUserId" => target["id"]
        },
        owner["token"]
      )

    assert warned.status == 200
    warned_body = json_body(warned)
    assert warned_body["executed"] == true
    assert warned_body["command"] == "warn"
    assert warned_body["replyContent"] =~ "@target"

    notifications = AnticeilChatApi.Core.Kv.get("community_notifications_#{target["id"]}", [])
    assert length(notifications) == 1
    assert hd(notifications)["title"] == "Peringatan Moderator"

    sound =
      request(:post, "/v1/community/slash-command", %{"command" => "/play ding"}, owner["token"])

    assert sound.status == 200
    assert json_body(sound)["replyContent"] =~ "ding"
  end

  test "soundboard requires channel access" do
    member = sign_up("sb-member@example.com")
    outsider = sign_up("sb-outsider@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["hub_sb", member["id"], "Sound Hub"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, is_private) VALUES ($1, $2, $3, FALSE)|,
      ["ch_sb", "hub_sb", "voice"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
      ["mem_sb", "hub_sb", member["id"]]
    )

    ok = request(:post, "/v1/channels/ch_sb/soundboard", %{"name" => "Ding"}, member["token"])
    assert ok.status == 200
    assert json_body(ok)["success"] == true

    denied =
      request(:post, "/v1/channels/ch_sb/soundboard", %{"name" => "Ding"}, outsider["token"])

    assert denied.status == 403
    assert json_body(denied)["error"] == "NOT_A_MEMBER"
  end

  test "shop gifts spend permanent dew and deliver the item" do
    sender = sign_up("gift-dew-sender@example.com")
    recipient = sign_up("gift-dew-recipient@example.com")

    Dew.credit_paid_dew(sender["id"], 200)

    self_gift =
      request(
        :post,
        "/v1/community/shop/gift",
        %{"itemId" => "gilded_botanical_frame", "recipientId" => sender["id"]},
        sender["token"]
      )

    assert self_gift.status == 400

    unknown =
      request(
        :post,
        "/v1/community/shop/gift",
        %{"itemId" => "not_an_item", "recipientId" => recipient["id"]},
        sender["token"]
      )

    assert unknown.status == 404

    sent =
      request(
        :post,
        "/v1/colony/shop/gift",
        %{
          "itemId" => "gilded_botanical_frame",
          "recipientId" => recipient["id"],
          "note" => "Untukmu"
        },
        sender["token"]
      )

    assert sent.status == 200
    sent_body = json_body(sent)
    assert sent_body["success"] == true
    assert sent_body["remainingDew"] == 60.0
    assert sent_body["gift"]["recipientUserId"] == recipient["id"]

    inventory = AnticeilChatApi.Core.Kv.get("community_shop_inventory_#{recipient["id"]}", [])
    assert Enum.any?(inventory, &(&1["id"] == "gilded_botanical_frame"))

    gifts = AnticeilChatApi.Core.Kv.get("billing_gifts_#{recipient["id"]}", [])
    assert length(gifts) == 1

    insufficient =
      request(
        :post,
        "/v1/community/shop/gift",
        %{"itemId" => "sleepy_kitty", "recipientId" => recipient["id"]},
        sender["token"]
      )

    assert insufficient.status == 400
    assert json_body(insufficient)["error"] == "INSUFFICIENT_DEW"
  end

  test "enterprise inquiries are validated and stored" do
    session = sign_up("enterprise@example.com")

    invalid =
      request(:post, "/v1/billing/enterprise-inquiry", %{"companyName" => ""}, session["token"])

    assert invalid.status == 400

    valid =
      request(
        :post,
        "/v1/billing/enterprise-inquiry",
        %{"companyName" => "PT Anticeil", "email" => "sales@anticeil.com", "seats" => 50},
        session["token"]
      )

    assert valid.status == 200
    body = json_body(valid)
    assert body["success"] == true
    assert body["inquiry"]["seats"] == 50

    stored = AnticeilChatApi.Core.Kv.get("billing_enterprise_inquiries", [])
    assert length(stored) == 1
    assert hd(stored)["companyName"] == "PT Anticeil"
  end
end
