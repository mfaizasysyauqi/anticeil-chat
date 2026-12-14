defmodule AnticeilWeb.AtlasScheduleTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  test "schedule crud, interval validation and plan limits" do
    session = sign_up("atlas-schedule@example.com")
    token = session["token"]

    list = request(:get, "/v1/users/me/atlas-schedules", nil, token)
    assert list.status == 200
    body = json_body(list)
    assert body["schedules"] == []
    assert body["usage"]["maxItems"] == 3
    assert body["usage"]["minIntervalMinutes"] == 1440
    assert body["planId"] == "free"

    too_short =
      request(
        :post,
        "/v1/users/me/atlas-schedules",
        %{"prompt" => "Ringkas inbox", "intervalMinutes" => 60},
        token
      )

    assert too_short.status == 409
    assert json_body(too_short)["error"] == "INTERVAL_TOO_SHORT"

    empty_prompt =
      request(
        :post,
        "/v1/users/me/atlas-schedules",
        %{"prompt" => "   ", "intervalMinutes" => 1440},
        token
      )

    assert empty_prompt.status == 400
    assert json_body(empty_prompt)["error"] == "INVALID_SCHEDULE"

    created =
      request(
        :post,
        "/v1/users/me/atlas-schedules",
        %{
          "title" => "Harian",
          "prompt" => "Ringkas aktivitas hari ini",
          "intervalMinutes" => 1440
        },
        token
      )

    assert created.status == 201
    schedule = json_body(created)["schedule"]
    assert schedule["status"] == "active"
    assert schedule["title"] == "Harian"

    paused =
      request(
        :post,
        "/v1/users/me/atlas-schedules/#{schedule["id"]}",
        %{"status" => "paused"},
        token
      )

    assert paused.status == 200
    assert json_body(paused)["schedule"]["status"] == "paused"

    for _ <- 1..3 do
      response =
        request(
          :post,
          "/v1/users/me/atlas-schedules",
          %{"prompt" => "Tugas rutin", "intervalMinutes" => 1440},
          token
        )

      assert response.status == 201
    end

    over_limit =
      request(
        :post,
        "/v1/users/me/atlas-schedules",
        %{"prompt" => "Tugas keempat", "intervalMinutes" => 1440},
        token
      )

    assert over_limit.status == 409
    assert json_body(over_limit)["error"] == "SCHEDULE_LIMIT_REACHED"

    deleted = request(:delete, "/v1/users/me/atlas-schedules/#{schedule["id"]}", nil, token)
    assert deleted.status == 200
    assert length(json_body(deleted)["schedules"]) == 3

    cleared = request(:delete, "/v1/users/me/atlas-schedules/runs/history", nil, token)
    assert cleared.status == 200
    assert json_body(cleared)["runs"] == []
  end

  test "schedule requires authentication" do
    response = request(:get, "/v1/users/me/atlas-schedules")
    assert response.status == 401
  end
end
