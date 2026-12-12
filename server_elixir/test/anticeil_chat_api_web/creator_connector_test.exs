defmodule AnticeilChatApiWeb.CreatorConnectorTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.CreatorIntegration
  alias AnticeilChatApi.Features.Community.Engine.ConnectorCreate

  test "creator channels are normalized for twitch and youtube" do
    assert {:ok, twitch} = CreatorIntegration.normalize_creator_channel("twitch", "https://www.twitch.tv/Some_User")
    assert twitch.accountName == "some_user"
    assert twitch.channelUrl == "https://www.twitch.tv/some_user"

    assert {:ok, twitch_handle} = CreatorIntegration.normalize_creator_channel("twitch", "@OtherUser")
    assert twitch_handle.accountName == "otheruser"

    assert {:error, _} = CreatorIntegration.normalize_creator_channel("twitch", "nama dengan spasipanjang")
    assert {:error, _} = CreatorIntegration.normalize_creator_channel("twitch", "")

    assert {:ok, yt_handle} = CreatorIntegration.normalize_creator_channel("youtube", "@MyChannel")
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
end

