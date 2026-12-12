defmodule AnticeilChatApiWeb.SettingsPayloadTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Core.Kv
  alias AnticeilChatApi.Features.Users.SettingsPayload

  test "user settings default and merge deeply" do
    user = sign_up("settings-user@example.com")

    assert {:ok, settings} = SettingsPayload.get_user_settings(user["id"])
    assert settings["appearance"]["theme"] == "dark"
    assert settings["voiceVideo"]["noiseSuppression"] == "krisp"
    assert settings["language"] == "id"
    assert settings["notifications"]["notifyStreaming"] == true

    Kv.set("user_settings_kv_#{user["id"]}", %{
      "appearance" => %{"theme" => "light"},
      "voiceVideo" => %{"streamFps" => 30}
    })

    assert {:ok, customized} = SettingsPayload.get_user_settings(user["id"])
    assert customized["appearance"]["theme"] == "light"
    assert customized["appearance"]["messageDisplay"] == "cozy"
    assert customized["voiceVideo"]["streamFps"] == 30
    assert customized["voiceVideo"]["noiseSuppression"] == "krisp"

    other = sign_up("settings-other@example.com")
    assert {:error, 403, _} = SettingsPayload.get_user_settings(user["id"], other["id"])
    assert {:error, 401, _} = SettingsPayload.get_user_settings(nil)
  end

  test "merge and voice normalization follow the node rules" do
    merged =
      SettingsPayload.merge_user_settings_object(
        %{"a" => %{"b" => 1, "c" => 2, "deep" => %{"x" => 1, "y" => 2}}},
        %{"a" => %{"b" => 9, "deep" => %{"x" => 5}}, "d" => [1]}
      )

    assert merged["a"]["b"] == 9
    assert merged["a"]["c"] == 2
    assert merged["a"]["deep"]["x"] == 5
    assert merged["a"]["deep"]["y"] == 2
    assert merged["d"] == [1]

    normalized =
      SettingsPayload.normalize_voice_video_settings(
        %{"voiceVideo" => %{"inputVolume" => 150}},
        %{
          "voiceVideo" => %{
            "noiseSuppression" => true,
            "streamResolution" => "8k",
            "streamFps" => 45,
            "pttReleaseDelay" => 5000,
            "moreSoundsState" => %{"cameraOn" => false}
          }
        }
      )

    vv = normalized["voiceVideo"]
    assert vv["noiseSuppression"] == "standard"
    assert vv["streamResolution"] == "1080p"
    assert vv["streamFps"] == 60
    assert vv["inputVolume"] == 100
    assert vv["pttReleaseDelay"] == 2000
    assert vv["moreSoundsState"]["cameraOn"] == false
    assert vv["moreSoundsState"]["userJoin"] == true
  end
end
