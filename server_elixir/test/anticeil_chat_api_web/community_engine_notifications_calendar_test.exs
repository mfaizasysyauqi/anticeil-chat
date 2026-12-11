defmodule AnticeilChatApiWeb.CommunityEngineNotificationsCalendarTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.{Calendar, MessageRequests, Notifications, State}

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_notifications CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_notifications (
      id VARCHAR(128) PRIMARY KEY,
      user_id VARCHAR(128) NOT NULL,
      actor_id VARCHAR(128),
      actor_name VARCHAR(256) NOT NULL,
      actor_avatar TEXT,
      type VARCHAR(64) DEFAULT 'mention',
      title VARCHAR(256) NOT NULL,
      summary TEXT DEFAULT '',
      channel_id VARCHAR(128),
      channel_name VARCHAR(128),
      hub_id VARCHAR(128),
      hub_name VARCHAR(256),
      message_id VARCHAR(128),
      target_user_ids TEXT,
      is_read BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_message_requests CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_message_requests (
      id VARCHAR(128) PRIMARY KEY,
      receiver_id VARCHAR(128) NOT NULL,
      sender_id VARCHAR(128) NOT NULL,
      sender_name VARCHAR(256) NOT NULL,
      sender_username VARCHAR(128),
      sender_avatar TEXT,
      initial_message TEXT NOT NULL,
      is_spam BOOLEAN DEFAULT FALSE,
      mutual_servers INT DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_calendar_events CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_calendar_events (
      id VARCHAR(128) PRIMARY KEY,
      user_id VARCHAR(128) NOT NULL,
      hub_id VARCHAR(128) NOT NULL,
      hub_name VARCHAR(256) DEFAULT 'Anticeil',
      channel_id VARCHAR(128),
      channel_name VARCHAR(256),
      title VARCHAR(256) NOT NULL,
      description TEXT DEFAULT '',
      type VARCHAR(64) DEFAULT 'meeting',
      start_time TIMESTAMP WITH TIME ZONE NOT NULL,
      end_time TIMESTAMP WITH TIME ZONE,
      status VARCHAR(64) DEFAULT 'scheduled',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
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

    Repo.query!(
      "TRUNCATE anticeil_notifications, anticeil_message_requests, anticeil_calendar_events, anticeil_community_members CASCADE"
    )

    State.put(:db_ready, true)
    :ok
  end

  test "notifications are created, listed and marked read" do
    actor = sign_up("notif-actor@example.com")
    target = sign_up("notif-target@example.com")

    assert {:error, 400, _} =
             Notifications.create_notification(actor["id"], %{"title" => "Tanpa penerima"})

    assert {:ok, created} =
             Notifications.create_notification(actor["id"], %{
               "targetUserIds" => [target["id"]],
               "title" => "Halo",
               "summary" => "Pesan untukmu",
               "type" => "mention"
             })

    assert created.createdCount == 1
    notification_id = hd(created.items)["id"]

    listed = Notifications.list_user_notifications(target["id"])
    assert Enum.any?(listed, &(&1["id"] == notification_id))
    assert Enum.find(listed, &(&1["id"] == notification_id))["isRead"] == false

    assert %{success: true} = Notifications.mark_notification_read(target["id"], notification_id)

    reread = Notifications.list_user_notifications(target["id"])
    assert Enum.find(reread, &(&1["id"] == notification_id))["isRead"] == true

    assert %{success: true} = Notifications.mark_all_notifications_read(target["id"])
  end

  test "message requests can be ignored and marked as spam" do
    Repo.query!(
      ~s|INSERT INTO anticeil_message_requests (id, receiver_id, sender_id, sender_name, initial_message) VALUES ($1, $2, $3, $4, $5)|,
      ["req_ignore", "receiver_1", "sender_1", "Sender", "Halo"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_message_requests (id, receiver_id, sender_id, sender_name, initial_message) VALUES ($1, $2, $3, $4, $5)|,
      ["req_spam", "receiver_1", "sender_2", "Sender 2", "Spam"]
    )

    assert {:ok, %{success: true, id: "req_ignore"}} = MessageRequests.ignore_message_request("req_ignore")

    [[remaining]] =
      Repo.query!("SELECT COUNT(*) FROM anticeil_message_requests WHERE id = $1", [
        "req_ignore"
      ]).rows

    assert remaining == 0

    assert {:ok, %{success: true}} = MessageRequests.spam_message_request("req_spam")

    [[is_spam]] =
      Repo.query!("SELECT is_spam FROM anticeil_message_requests WHERE id = $1", [
        "req_spam"
      ]).rows

    assert is_spam == true
  end

  test "calendar events are created and listed" do
    user = sign_up("calendar-user@example.com")

    assert {:error, 400, _} = Calendar.create_event(user["id"], %{"title" => "Tanpa waktu"})

    start_time = DateTime.utc_now() |> DateTime.add(3600, :second) |> DateTime.to_iso8601()

    assert {:ok, event} =
             Calendar.create_event(user["id"], %{
               "title" => "Rapat Tim",
               "startTime" => start_time,
               "type" => "meeting"
             })

    assert event["title"] == "Rapat Tim"

    assert {:ok, events} = Calendar.get_events(user["id"])
    assert Enum.any?(events, &(&1["id"] == event["id"]))

    kv_events = AnticeilChatApi.Core.Kv.get("colony_calendar_kv", [])
    assert Enum.any?(kv_events, &(&1["id"] == event["id"]))
  end
end

