defmodule AnticeilChatApiWeb.CreatorConnectorTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.CreatorIntegration
  alias AnticeilChatApi.Features.Community.Engine.ConnectorCreate

  test "creator channels are normalized for twitch and youtube" do
    assert {:ok, twitch} =
             CreatorIntegration.normalize_creator_channel(
               "twitch",
               "https://www.twitch.tv/Some_User"
             )

    assert twitch.accountName == "some_user"
    assert twitch.channelUrl == "https://www.twitch.tv/some_user"

    assert {:ok, twitch_handle} =
             CreatorIntegration.normalize_creator_channel("twitch", "@OtherUser")

    assert twitch_handle.accountName == "otheruser"

    assert {:error, _} =
             CreatorIntegration.normalize_creator_channel("twitch", "nama dengan spasipanjang")

    assert {:error, _} = CreatorIntegration.normalize_creator_channel("twitch", "")

    assert {:ok, yt_handle} =
             CreatorIntegration.normalize_creator_channel("youtube", "@MyChannel")

    assert yt_handle.accountName == "@MyChannel"
    assert yt_handle.channelUrl == "https://www.youtube.com/@MyChannel"

    assert {:ok, yt_url} =
             CreatorIntegration.normalize_creator_channel(
               "youtube",
               "https://www.youtube.com/channel/UCabcdefghij"
             )

    assert yt_url.accountName == "UCabcdefghij"

    assert {:error, _} = CreatorIntegration.normalize_creator_channel("youtube", "!!")
  end

  test "connector creation validates platform, oauth and skips public lookup when requested" do
    user = sign_up("conn-create@example.com")

    assert {:error, 401, _} = ConnectorCreate.create_connector(nil, %{"platformId" => "github"})

    assert {:error, 400, _} =
             ConnectorCreate.create_connector(user["id"], %{"platformId" => "myspace"})

    assert {:error, 401, %{error: "GITHUB_OAUTH_REQUIRED"}} =
             ConnectorCreate.create_connector(user["id"], %{"platformId" => "github"})

    assert {:ok, connector} =
             ConnectorCreate.create_connector(user["id"], %{
               "platformId" => "twitch",
               "channelUrl" => "https://www.twitch.tv/some_user",
               "skipPublicLookup" => true
             })

    assert connector["platformId"] == "twitch"
    assert connector["accountName"] == "some_user"
    assert connector["verifiedOnline"] == false
    assert connector["displayOnProfile"] == true

    stored = AnticeilChatApi.Core.Kv.get("community_connectors_#{user["id"]}", [])
    assert Enum.any?(stored, &(&1["platformId"] == "twitch"))

    assert %{verifiedOnline: false, emotes: []} =
             CreatorIntegration.verify_creator_channel_public(
               "twitch",
               %{accountName: "some_user", channelUrl: "https://www.twitch.tv/some_user"},
               %{skipLookup: true}
             )
  end

  test "creator integrations are saved per hub and provider" do
    _user = sign_up("creator-save@example.com")
    hub_id = "hub_creator_#{System.unique_integer([:positive])}"

    assert CreatorIntegration.get_hub_integrations_record(hub_id) == %{}

    assert {:ok, result} =
             CreatorIntegration.save_creator_integration(
               hub_id,
               "twitch",
               %{
                 "channelUrl" => "https://twitch.tv/streamer_one",
                 "skipPublicLookup" => true,
                 "gracePeriodDays" => 14,
                 "syncEmotes" => true,
                 "autoAssignRole" => false
               },
               "Admin"
             )

    entry = result.integration
    assert entry["connected"] == true
    assert entry["accountName"] == "streamer_one"
    assert entry["gracePeriodDays"] == 14
    assert entry["syncEmotes"] == true
    assert entry["autoAssignRole"] == false
    assert entry["liveAnnouncementsEnabled"] == true

    stored = CreatorIntegration.get_hub_integrations_record(hub_id)
    assert stored["twitch"]["accountName"] == "streamer_one"

    first_connected = entry["connectedAt"]

    assert {:ok, second} =
             CreatorIntegration.save_creator_integration(hub_id, "twitch", %{
               "channelUrl" => "streamer_one",
               "skipPublicLookup" => true
             })

    assert second.integration["connectedAt"] == first_connected
    assert second.integration["gracePeriodDays"] == 14

    assert {:error, 400, _} =
             CreatorIntegration.save_creator_integration(hub_id, "twitch", %{"channelUrl" => ""})

    assert {:ok, yt} =
             CreatorIntegration.save_creator_integration(hub_id, "youtube", %{
               "channelUrl" => "@MyChannel",
               "skipPublicLookup" => true
             })

    assert yt.integration["channelName"] == "@MyChannel"
    assert yt.integration["syncEmotes"] == nil
  end

  test "live announcements and disconnects update hub integrations" do
    _user = sign_up("creator-live@example.com")
    hub_id = "hub_creator_live_#{System.unique_integer([:positive])}"

    assert {:ok, _} =
             CreatorIntegration.save_creator_integration(
               hub_id,
               "twitch",
               %{
                 "channelUrl" => "streamer_two",
                 "skipPublicLookup" => true,
                 "notificationChannelId" => "ch_live"
               },
               "Admin"
             )

    assert {:ok, message} =
             CreatorIntegration.announce_creator_live_test(hub_id, "twitch", %{}, "Admin")

    assert message["channelId"] == "ch_live"
    assert message["senderRole"] == "bot"
    assert message["content"] =~ "LIVE di Twitch"
    assert hd(message["attachments"])["type"] == "embed"

    stored = CreatorIntegration.get_hub_integrations_record(hub_id)
    assert stored["twitch"]["connected"] == true

    assert {:ok, %{integrations: remaining}} =
             CreatorIntegration.disconnect_creator_integration(hub_id, "twitch", "Admin")

    assert remaining["twitch"] == nil

    assert {:error, 400, _} = CreatorIntegration.announce_creator_live_test(hub_id, "twitch", %{})
  end
end
