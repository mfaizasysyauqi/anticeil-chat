defmodule AnticeilWeb.SchedulerDisplayTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.DisplayStyles
  alias Anticeil.Features.Community.Runtime.Scheduler

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_calendar_events CASCADE")
    Repo.query!("DROP TABLE IF EXISTS anticeil_community_messages CASCADE")
    Repo.query!("DROP TABLE IF EXISTS anticeil_user_profiles CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_calendar_events (
      id VARCHAR(128) PRIMARY KEY,
      user_id VARCHAR(128),
      hub_id VARCHAR(128),
      hub_name VARCHAR(256),
      channel_id VARCHAR(128),
      channel_name VARCHAR(256),
      title VARCHAR(256),
      description TEXT,
      status VARCHAR(64) DEFAULT 'scheduled',
      start_time TIMESTAMP WITH TIME ZONE NOT NULL,
      end_time TIMESTAMP WITH TIME ZONE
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
      attachments TEXT DEFAULT '[]',
      reactions TEXT DEFAULT '{}',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_user_profiles (
      user_id VARCHAR(128) PRIMARY KEY,
      avatar_url TEXT,
      widgets JSONB DEFAULT '{}'::jsonb
    )
    """)

    :ok
  end

  test "scheduler sends due calendar messages and cancels channelless events" do
    past = DateTime.add(DateTime.utc_now(), -120, :second)

    Repo.query!(
      """
      INSERT INTO anticeil_calendar_events (id, user_id, hub_id, channel_id, title, description, status, start_time)
      VALUES ($1, $2, $3, $4, $5, $6, 'scheduled', $7)
      """,
      ["ev_due", "user_sched", "hub_sched", "ch_sched", "Rapat", "Isi jadwal unik 123", past]
    )

    Repo.query!(
      """
      INSERT INTO anticeil_calendar_events (id, user_id, hub_id, channel_id, title, status, start_time)
      VALUES ($1, $2, $3, NULL, $4, 'scheduled', $5)
      """,
      ["ev_no_channel", "user_sched", "hub_sched", "Tanpa channel", past]
    )

    _ = Scheduler.tick()

    [[status]] =
      Repo.query!("SELECT status FROM anticeil_calendar_events WHERE id = $1", ["ev_due"]).rows

    assert status == "sent"

    [[cancelled]] =
      Repo.query!("SELECT status FROM anticeil_calendar_events WHERE id = $1", [
        "ev_no_channel"
      ]).rows

    assert cancelled == "cancelled"

    [[message_count]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_community_messages WHERE channel_id = $1 AND content = $2",
        [
          "ch_sched",
          "Isi jadwal unik 123"
        ]
      ).rows

    assert message_count == 1
  end

  test "display name styles are collected from profile widgets" do
    user = sign_up("display-style@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_user_profiles (user_id, widgets) VALUES ($1, $2::jsonb)|,
      [user["id"], Jason.encode!(%{"displayNameStyle" => "gradient"})]
    )

    other = sign_up("display-default@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_user_profiles (user_id, widgets) VALUES ($1, $2::jsonb)|,
      [other["id"], Jason.encode!(%{"displayNameStyle" => "default"})]
    )

    styles = DisplayStyles.get_display_name_styles()
    assert styles["styles"][user["id"]] == "gradient"
    refute Map.has_key?(styles["styles"], other["id"])
  end

  test "presence routes dispatch through the engine" do
    user = sign_up("presence-route@example.com")

    default = request(:get, "/v1/users/me/presence", nil, user["token"])
    assert default.status == 200
    assert json_body(default)["status"] == "online"

    updated = request(:put, "/v1/users/me/presence", %{"status" => "dnd"}, user["token"])
    assert updated.status == 200
    assert json_body(updated)["success"] == true

    reread = request(:get, "/v1/users/@me/presence", nil, user["token"])
    assert json_body(reread)["status"] == "dnd"

    settings = request(:get, "/v1/users/me/settings", nil, user["token"])
    assert settings.status == 200
    assert json_body(settings)["appearance"]["theme"] == "dark"
  end
end

