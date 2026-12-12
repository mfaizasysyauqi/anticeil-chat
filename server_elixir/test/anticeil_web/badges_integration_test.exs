defmodule AnticeilChatApiWeb.BadgesIntegrationTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  test "badges summary lists every non-staff badge for a fresh account" do
    session = sign_up("badges@example.com")

    response = request(:get, "/v1/users/me/badges", nil, session["token"])
    assert response.status == 200
    body = json_body(response)

    assert body["userId"] == session["id"]
    assert length(body["badges"]) == 10
    refute Enum.any?(body["badges"], &(&1["id"] == "anticeil_staff"))
    assert body["stats"]["playtimeSeconds"] == 0
    assert body["stats"]["streamSeconds"] == 0
    assert body["dewBalance"] == 0

    legacy = Enum.find(body["badges"], &(&1["id"] == "legacy_account"))
    assert legacy["unlocked"] == true
    assert body["unlockedCount"] == 1
  end

  test "telemetry unlocks playtime and game variety badges" do
    session = sign_up("badges-tel@example.com")

    first =
      request(
        :post,
        "/v1/users/me/badges/telemetry",
        %{"kind" => "game", "deltaSeconds" => 300, "gameName" => "Stardew Valley"},
        session["token"]
      )

    assert first.status == 200
    assert json_body(first)["stats"]["playtimeSeconds"] == 300

    last =
      Enum.reduce(2..12, first, fn index, _acc ->
        request(
          :post,
          "/v1/users/me/badges/telemetry",
          %{
            "kind" => "game",
            "deltaSeconds" => 300,
            "gameName" => if(index == 2, do: "Minecraft", else: "Stardew Valley")
          },
          session["token"]
        )
      end)

    last_body = json_body(last)
    assert last_body["stats"]["playtimeSeconds"] == 3600
    assert last_body["stats"]["uniqueGamesCount"] == 2

    game_hours = Enum.find(last_body["badges"], &(&1["id"] == "game_hours"))
    assert game_hours["unlocked"] == true
    assert game_hours["currentTierId"] == "casual"

    variety = Enum.find(last_body["badges"], &(&1["id"] == "game_variety"))
    assert variety["unlocked"] == true

    stream =
      request(
        :post,
        "/v1/users/me/badges/telemetry",
        %{"kind" => "stream", "deltaSeconds" => 300},
        session["token"]
      )

    stream_body = json_body(stream)
    assert stream_body["stats"]["streamSeconds"] == 300
    streaming = Enum.find(stream_body["badges"], &(&1["id"] == "stream_hours"))
    assert streaming["unlocked"] == false
  end

  test "telemetry is clamped and respects the privacy setting" do
    session = sign_up("badges-priv@example.com")

    clamped =
      request(
        :post,
        "/v1/users/me/badges/telemetry",
        %{"kind" => "game", "deltaSeconds" => 999_999},
        session["token"]
      )

    assert json_body(clamped)["stats"]["playtimeSeconds"] == 300

    AnticeilChatApi.Core.Kv.set("user_settings_kv_#{session["id"]}", %{
      "privacy" => %{"useDataForImprovement" => false}
    })

    skipped =
      request(
        :post,
        "/v1/users/me/badges/telemetry",
        %{"kind" => "game", "deltaSeconds" => 300},
        session["token"]
      )

    body = json_body(skipped)
    assert body["skipped"] == true
    assert body["reason"] == "useDataForImprovement_disabled"
    assert body["stats"]["playtimeSeconds"] == 300
  end

  test "preferences hide badges, reorder them and mark them seen" do
    session = sign_up("badges-prefs@example.com")

    Enum.each(1..12, fn _ ->
      request(
        :post,
        "/v1/users/me/badges/telemetry",
        %{"kind" => "game", "deltaSeconds" => 300, "gameName" => "A game"},
        session["token"]
      )
    end)

    hidden =
      request(
        :put,
        "/v1/users/me/badges/preferences",
        %{"hiddenBadges" => ["game_hours"], "badgeOrder" => ["game_hours"]},
        session["token"]
      )

    assert hidden.status == 200
    hidden_body = json_body(hidden)
    assert hidden_body["success"] == true

    game_hours = Enum.find(hidden_body["badges"], &(&1["id"] == "game_hours"))
    assert game_hours["visibleOnProfile"] == false
    assert hd(hidden_body["badges"])["id"] == "game_hours"

    seen =
      request(
        :post,
        "/v1/users/me/badges/seen",
        %{"badgeIds" => ["game_hours:casual"]},
        session["token"]
      )

    game_hours = Enum.find(json_body(seen)["badges"], &(&1["id"] == "game_hours"))
    assert game_hours["isUnseen"] == false
  end

  test "viewing another user's badges strips personal unseen state" do
    owner = sign_up("badges-owner@example.com")
    viewer = sign_up("badges-viewer@example.com")

    request(
      :post,
      "/v1/users/me/badges/telemetry",
      %{"kind" => "game", "deltaSeconds" => 3600},
      owner["token"]
    )

    response = request(:get, "/v1/users/#{owner["id"]}/badges", nil, viewer["token"])
    assert response.status == 200
    body = json_body(response)
    assert body["unseenCount"] == 0
    assert Enum.all?(body["badges"], &(&1["isUnseen"] == false))
  end

  test "staff badge only appears for platform admins" do
    session = sign_up("badges-staff@example.com")
    previous = System.get_env("PLATFORM_ADMIN_EMAILS")
    System.put_env("PLATFORM_ADMIN_EMAILS", "badges-staff@example.com")

    on_exit(fn ->
      if previous,
        do: System.put_env("PLATFORM_ADMIN_EMAILS", previous),
        else: System.delete_env("PLATFORM_ADMIN_EMAILS")
    end)

    response = request(:get, "/v1/users/me/badges", nil, session["token"])
    body = json_body(response)
    staff = Enum.find(body["badges"], &(&1["id"] == "anticeil_staff"))
    assert staff != nil
    assert staff["unlocked"] == true
  end
end
