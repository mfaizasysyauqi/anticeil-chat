defmodule AnticeilWeb.LiveLocationApiTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  setup do
    Anticeil.Features.Location.Data.LiveLocations.ensure_table()
    Anticeil.Core.Db.query("TRUNCATE anticeil_live_locations")
    :ok
  end

  test "starts, updates, lists and stops a live location share" do
    session = sign_up("live-location@example.com")
    token = session["token"]
    channel_id = "ch_test_live_location"

    started =
      request(
        :post,
        "/v1/colony/channels/#{channel_id}/live-location",
        %{"latitude" => -6.2, "longitude" => 106.8, "accuracy" => 15, "durationMinutes" => 15},
        token
      )

    assert started.status == 200
    share = json_body(started)["share"]
    assert share["channelId"] == channel_id
    assert share["latitude"] == -6.2

    listed = request(:get, "/v1/colony/channels/#{channel_id}/live-location", nil, token)
    assert [%{"id" => listed_id}] = json_body(listed)["shares"]
    assert listed_id == share["id"]

    updated =
      request(
        :put,
        "/v1/colony/channels/#{channel_id}/live-location/#{share["id"]}",
        %{"latitude" => -6.3, "longitude" => 106.9},
        token
      )

    assert updated.status == 200
    assert json_body(updated)["share"]["latitude"] == -6.3

    stopped =
      request(
        :delete,
        "/v1/colony/channels/#{channel_id}/live-location/#{share["id"]}",
        nil,
        token
      )

    assert stopped.status == 200
    assert json_body(stopped)["share"]["ended"] == true

    history = request(:get, "/v1/colony/channels/#{channel_id}/live-location", nil, token)
    assert [%{"ended" => true}] = json_body(history)["shares"]
  end

  test "rejects invalid coordinates and clamps the max duration to 8 hours" do
    session = sign_up("live-location-2@example.com")
    token = session["token"]
    channel_id = "ch_test_live_location_2"

    invalid =
      request(
        :post,
        "/v1/colony/channels/#{channel_id}/live-location",
        %{"latitude" => 999, "longitude" => 0},
        token
      )

    assert invalid.status == 400

    started =
      request(
        :post,
        "/v1/colony/channels/#{channel_id}/live-location",
        %{"latitude" => 1.0, "longitude" => 2.0, "durationMinutes" => 60 * 24 * 30},
        token
      )

    assert started.status == 200
    share = json_body(started)["share"]
    started_at = DateTime.from_iso8601(share["startedAt"]) |> elem(1)
    expires_at = DateTime.from_iso8601(share["expiresAt"]) |> elem(1)
    assert DateTime.diff(expires_at, started_at, :minute) <= 480
  end
end
