defmodule AnticeilChatApiWeb.CommunityMessagesTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_community_messages")

    Repo.query!("""
    CREATE TABLE anticeil_community_messages (
      id VARCHAR(128) PRIMARY KEY,
      channel_id VARCHAR(128),
      sender_id VARCHAR(128),
      sender_name VARCHAR,
      content TEXT,
      attachments JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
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
      communication_disabled_until TIMESTAMP WITH TIME ZONE,
      timeout_reason VARCHAR,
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
      "TRUNCATE anticeil_community_messages, anticeil_community_hubs, anticeil_community_members, anticeil_community_audit_log CASCADE"
    )

    :ok
  end

  test "poll vote replaces the caller's previous votes" do
    session = sign_up("poll@example.com")
    channel_id = "dm-#{session["id"]}"

    attachments = [
      %{
        "type" => "poll",
        "pollData" => %{
          "question" => "Pilih?",
          "answers" => [
            %{"id" => "a1", "text" => "Satu", "votes" => []},
            %{"id" => "a2", "text" => "Dua", "votes" => []}
          ]
        }
      }
    ]

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, content, attachments) VALUES ($1, $2, $3, $4, $5::jsonb)",
      ["msg_poll", channel_id, session["id"], "poll", Jason.encode!(attachments)]
    )

    AnticeilChatApi.Core.Kv.set("colony_messages_#{channel_id}", [
      %{
        "id" => "msg_poll",
        "poll" => %{"answers" => [%{"id" => "a1", "votes" => []}, %{"id" => "a2", "votes" => []}]}
      }
    ])

    first =
      request(
        :post,
        "/v1/colony/messages/msg_poll/poll-vote",
        %{"channelId" => channel_id, "answerIds" => ["a1"]},
        session["token"]
      )

    assert first.status == 200
    assert json_body(first)["success"] == true

    [[attachments_json]] =
      Repo.query!("SELECT attachments FROM anticeil_community_messages WHERE id = $1", [
        "msg_poll"
      ]).rows

    attachments_decoded =
      if is_binary(attachments_json), do: Jason.decode!(attachments_json), else: attachments_json

    poll = hd(attachments_decoded)["pollData"]
    a1 = Enum.find(poll["answers"], &(&1["id"] == "a1"))
    a2 = Enum.find(poll["answers"], &(&1["id"] == "a2"))
    assert session["id"] in a1["votes"]
    assert a2["votes"] == []

    second =
      request(
        :post,
        "/api/v1/colony/messages/msg_poll/poll-vote",
        %{"channelId" => channel_id, "answerIds" => ["a2"]},
        session["token"]
      )

    assert second.status == 200
    [kv_message] = AnticeilChatApi.Core.Kv.get("colony_messages_#{channel_id}")
    a2_kv = Enum.find(kv_message["poll"]["answers"], &(&1["id"] == "a2"))
    a1_kv = Enum.find(kv_message["poll"]["answers"], &(&1["id"] == "a1"))
    assert session["id"] in a2_kv["votes"]
    refute session["id"] in a1_kv["votes"]
  end

  test "reports are recorded, listed for moderators and resolved" do
    owner = sign_up("report-owner@example.com")
    member = sign_up("report-member@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      ["hub_report", owner["id"], "Report Hub"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
      ["mem_report", "hub_report", member["id"]]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content) VALUES ($1, $2, $3, $4, $5)",
      ["msg_report", "ch_report", member["id"], "Member", "Isi pesan tidak pantas"]
    )

    reported =
      request(
        :post,
        "/v1/colony/messages/msg_report/report",
        %{"reason" => "Spam", "colonyId" => "hub_report"},
        owner["token"]
      )

    assert reported.status == 200
    report = json_body(reported)["report"]
    assert report["messageId"] == "msg_report"
    assert report["hubId"] == "hub_report"
    assert report["status"] == "open"

    denied = request(:get, "/v1/colonies/hub_report/reports", nil, member["token"])
    assert denied.status == 403
    assert json_body(denied)["error"] == "MISSING_PERMISSIONS"

    listed = request(:get, "/v1/colonies/hub_report/reports", nil, owner["token"])
    assert listed.status == 200
    assert length(json_body(listed)) == 1

    resolved =
      request(
        :patch,
        "/v1/colonies/hub_report/reports/#{report["id"]}",
        %{"status" => "dismissed"},
        owner["token"]
      )

    assert resolved.status == 200
    assert json_body(resolved)["report"]["status"] == "dismissed"

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content) VALUES ($1, $2, $3, $4, $5)",
      ["msg_report_2", "ch_report", member["id"], "Member", "Pesan kedua"]
    )

    second_report =
      request(
        :post,
        "/v1/messages/msg_report_2/report",
        %{"reason" => "Ulangi", "colonyId" => "hub_report"},
        owner["token"]
      )
      |> json_body()
      |> Map.fetch!("report")

    deleted =
      request(
        :patch,
        "/api/v1/colony/colonies/hub_report/reports/#{second_report["id"]}",
        %{"status" => "resolved", "deleteMessage" => true},
        owner["token"]
      )

    assert deleted.status == 200
    assert json_body(deleted)["report"]["deletedMessage"] == true

    remaining =
      Repo.query!("SELECT COUNT(*) FROM anticeil_community_messages WHERE id = $1", [
        "msg_report_2"
      ]).rows

    assert remaining == [[0]]
  end
end
