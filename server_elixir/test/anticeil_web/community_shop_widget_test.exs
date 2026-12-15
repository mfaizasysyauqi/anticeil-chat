defmodule AnticeilWeb.CommunityShopWidgetTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.{Kv, Time}

  setup do
    for table <- [
          "anticeil_community_channels",
          "anticeil_community_hubs",
          "anticeil_community_members"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      invite_code VARCHAR,
      custom_invite_vanity VARCHAR,
      engagement_settings JSONB,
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
      type VARCHAR DEFAULT 'text',
      user_limit INT,
      is_private BOOLEAN DEFAULT FALSE,
      is_direct_message BOOLEAN DEFAULT FALSE,
      category VARCHAR,
      participants JSONB,
      permission_overwrites JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_community_channels, anticeil_community_hubs, anticeil_community_members CASCADE"
    )

    :ok
  end

  test "user games CRUD" do
    session = sign_up("games@example.com")

    assert request(:get, "/v1/community/games", nil, session["token"]) |> json_body() == []

    created =
      request(:post, "/v1/community/games", %{"name" => "Stardew Valley"}, session["token"])

    assert created.status == 200
    game = json_body(created)
    assert game["name"] == "Stardew Valley"
    assert game["id"] != nil

    listed = request(:get, "/v1/community/games", nil, session["token"]) |> json_body()
    assert length(listed) == 1

    updated =
      request(:put, "/v1/community/games/#{game["id"]}", %{"name" => "Stardew"}, session["token"])

    assert json_body(updated)["success"] == true

    assert hd(request(:get, "/v1/community/games", nil, session["token"]) |> json_body())["name"] ==
             "Stardew"

    deleted = request(:delete, "/v1/community/games/#{game["id"]}", nil, session["token"])
    assert json_body(deleted)["success"] == true
    assert request(:get, "/v1/community/games", nil, session["token"]) |> json_body() == []
  end

  test "activity respects privacy settings" do
    session = sign_up("activity@example.com")
    other = sign_up("activity-viewer@example.com")

    saved =
      request(
        :put,
        "/v1/community/activity",
        %{"title" => "Visual Studio Code", "type" => "app"},
        session["token"]
      )

    assert saved.status == 200
    assert json_body(saved)["activity"]["title"] == "Visual Studio Code"

    own_view =
      request(:get, "/v1/community/activity?userId=#{session["id"]}", nil, session["token"])

    assert json_body(own_view)["title"] == "Visual Studio Code"

    other_view =
      request(:get, "/v1/community/activity?userId=#{session["id"]}", nil, other["token"])

    assert json_body(other_view)["title"] == "Visual Studio Code"

    Kv.set("user_settings_kv_#{session["id"]}", %{
      "privacy" => %{"showProfileActivity" => false},
      "activityPrivacy" => %{"shareMyActivity" => false}
    })

    hidden_view =
      request(:get, "/v1/community/activity?userId=#{session["id"]}", nil, other["token"])

    assert json_body(hidden_view) == nil

    hidden_save =
      request(:put, "/v1/community/activity", %{"title" => "Secret"}, session["token"])

    assert json_body(hidden_save)["hiddenByPrivacy"] == true
    assert json_body(hidden_save)["activity"] == nil
  end

  test "shop catalog update requires platform admin" do
    session = sign_up("shop-admin@example.com")
    plain = sign_up("shop-plain@example.com")

    denied =
      request(
        :put,
        "/v1/community/shop/items/new_item",
        %{"name" => "Item Baru"},
        plain["token"]
      )

    assert denied.status == 403

    previous = System.get_env("PLATFORM_ADMIN_EMAILS")
    System.put_env("PLATFORM_ADMIN_EMAILS", "shop-admin@example.com")

    on_exit(fn ->
      if previous,
        do: System.put_env("PLATFORM_ADMIN_EMAILS", previous),
        else: System.delete_env("PLATFORM_ADMIN_EMAILS")
    end)

    allowed =
      request(
        :put,
        "/v1/community/shop/items/new_item",
        %{"name" => "Item Baru", "priceDew" => 99},
        session["token"]
      )

    assert allowed.status == 200
    item = json_body(allowed)["item"]
    assert item["id"] == "new_item"
    assert item["priceDew"] == 99
    assert item["priceOrbs"] == 99
    assert item["allowDew"] == true

    stored = Kv.get("community_shop_items", [])
    assert Enum.any?(stored, &(&1["id"] == "new_item"))
  end

  test "notifications can be deleted individually and cleared" do
    session = sign_up("notif-delete@example.com")
    key = "community_notifications_#{session["id"]}"
    Kv.set(key, [%{"id" => "n1"}, %{"id" => "n2"}])

    deleted = request(:delete, "/v1/community/notifications/n1", nil, session["token"])
    assert json_body(deleted)["success"] == true
    assert length(Kv.get(key)) == 1

    cleared = request(:delete, "/v1/notifications", nil, session["token"])
    assert json_body(cleared)["success"] == true
    assert Kv.get(key) == []
  end

  test "widget payload, html and activity feed" do
    owner = sign_up("widget-owner@example.com")
    member = sign_up("widget-member@example.com")
    away = sign_up("widget-away@example.com")

    Repo.query!(
      """
      INSERT INTO anticeil_community_hubs (id, owner_id, name, invite_code, engagement_settings)
      VALUES ($1, $2, $3, $4, $5::jsonb)
      """,
      [
        "hub_widget",
        owner["id"],
        "Widget Hub",
        "wcode",
        Jason.encode!(%{"widgetEnabled" => true})
      ]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, is_private) VALUES ($1, $2, $3, FALSE)|,
      ["ch_pub", "hub_widget", "umum"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_channels (id, hub_id, name, is_private) VALUES ($1, $2, $3, TRUE)|,
      ["ch_priv", "hub_widget", "rahasia"]
    )

    for {user, index} <- Enum.with_index([owner, member, away]) do
      Repo.query!(
        ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'member')|,
        ["mem_w_#{index}", "hub_widget", user["id"]]
      )
    end

    Kv.set("user_presence_map_kv", %{away["id"] => %{"status" => "offline"}})

    widget = request(:get, "/v1/colonies/hub_widget/widget.json")
    assert widget.status == 200
    widget_body = json_body(widget)
    assert widget_body["name"] == "Widget Hub"
    assert widget_body["instant_invite"] == "/invite/wcode"
    assert widget_body["total_members"] == 3
    assert widget_body["presence_count"] == 2
    assert length(widget_body["channels"]) == 1
    assert hd(widget_body["channels"])["name"] == "umum"

    html = request(:get, "/widget?id=hub_widget&theme=light")
    assert html.status == 200
    assert html.resp_body =~ "Widget Hub"
    assert html.resp_body =~ "umum"

    Kv.set("community_user_activity_#{member["id"]}", %{
      "title" => "Figma",
      "subtitle" => "Designing",
      "icon" => "🎨",
      "type" => "app",
      "startedAt" => Time.now_iso(),
      "updatedAt" => Time.now_iso()
    })

    feed = request(:get, "/v1/colonies/hub_widget/activity-feed")
    assert feed.status == 200
    feed_body = json_body(feed)
    assert feed_body["enabled"] == true
    assert length(feed_body["items"]) == 1
    assert hd(feed_body["items"])["title"] == "Figma"

    Kv.set("user_settings_kv_#{member["id"]}", %{
      "privacy" => %{"showProfileActivity" => false},
      "activityPrivacy" => %{"shareMyActivity" => false}
    })

    hidden_feed = request(:get, "/v1/colonies/hub_widget/activity-feed") |> json_body()
    assert hidden_feed["items"] == []

    Repo.query!(
      ~s|UPDATE anticeil_community_hubs SET engagement_settings = $2::jsonb WHERE id = $1|,
      ["hub_widget", Jason.encode!(%{"widgetEnabled" => false})]
    )

    disabled = request(:get, "/v1/colonies/hub_widget/widget.json")
    assert disabled.status == 403

    missing = request(:get, "/v1/colonies/hub_missing/widget.json")
    assert missing.status == 404
  end
end
