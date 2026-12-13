defmodule AnticeilWeb.CreatorOAuthTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.Kv
  alias Anticeil.Features.Community.CreatorIntegration
  alias Anticeil.Features.Community.Engine.{ConnectorCreate, Connectors}

  test "creator connector prefers the OAuth identity" do
    user = sign_up("creator-oauth-conn@example.com")
    seed_twitch_connector(user["id"])

    assert {:ok, connector} =
             ConnectorCreate.create_connector(user["id"], %{"platformId" => "twitch"})

    assert connector["oauthConnected"] == true
    assert connector["accountName"] == "oauth_streamer"
    assert connector["verifiedOnline"] == true

    list = Connectors.get_connectors(user["id"])

    assert Enum.any?(
             list,
             &(&1["platformId"] == "twitch" and &1["oauthConnected"] == true)
           )
  end

  test "creator integration records the OAuth identity" do
    user = sign_up("creator-oauth-save@example.com")
    seed_twitch_connector(user["id"])
    hub_id = "hub_oauth_#{System.unique_integer([:positive])}"

    assert {:ok, result} =
             CreatorIntegration.save_creator_integration(
               hub_id,
               "twitch",
               %{},
               "Admin",
               %{user_id: user["id"]}
             )

    entry = result.integration
    assert entry["oauthConnected"] == true
    assert entry["accountName"] == "oauth_streamer"
    assert entry["oauthAccountId"] == "tw-123"
    assert entry["oauthUserId"] == user["id"]
    assert entry["verifiedOnline"] == true
  end

  test "creator connector status and disconnect endpoints" do
    user = sign_up("creator-oauth-http@example.com")
    token = user["token"]
    assert is_binary(token)

    seed_twitch_connector(user["id"])

    status = request(:get, "/v1/connectors/creator/twitch/status", nil, token)
    body = json_body(status)
    assert status.status == 200
    assert body["connected"] == true
    assert body["accountName"] == "oauth_streamer"
    assert body["configured"] == false

    init =
      request(
        :post,
        "/v1/connectors/creator/twitch/authorize-init",
        %{"origin" => "http://localhost:3000"},
        token
      )

    assert init.status == 400
    assert json_body(init)["error"] == "twitch_OAUTH_NOT_CONFIGURED"

    disconnected = request(:delete, "/v1/connectors/creator/twitch", nil, token)
    assert disconnected.status == 200
    assert Kv.get("twitch_connector_#{user["id"]}") == nil
  end

  test "creator integration routes are dispatched through the engine" do
    user = sign_up("creator-oauth-route@example.com")
    token = user["token"]
    seed_twitch_connector(user["id"])
    hub_id = "hub_route_#{System.unique_integer([:positive])}"

    saved =
      request(
        :put,
        "/v1/colonies/#{hub_id}/integrations/twitch",
        %{"gracePeriodDays" => 7},
        token
      )

    assert saved.status == 200
    saved_body = json_body(saved)
    assert saved_body["integration"]["oauthConnected"] == true
    assert saved_body["integration"]["accountName"] == "oauth_streamer"

    disconnected =
      request(:delete, "/v1/colonies/#{hub_id}/integrations/twitch", nil, token)

    assert disconnected.status == 200
    assert json_body(disconnected)["integrations"] == %{}
  end

  defp seed_twitch_connector(user_id) do
    Kv.set("twitch_connector_#{user_id}", %{
      "accessToken" => "twitch-token",
      "accountName" => "oauth_streamer",
      "displayName" => "OAuth Streamer",
      "avatarUrl" => "https://example.com/twitch.png",
      "profileUrl" => "https://www.twitch.tv/oauth_streamer",
      "accountId" => "tw-123"
    })
  end
end
