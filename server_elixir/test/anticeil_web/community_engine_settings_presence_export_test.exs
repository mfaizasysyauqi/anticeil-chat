defmodule AnticeilWeb.CommunityEngineSettingsPresenceExportTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.Kv
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Users.{DataExport, SettingsPayload}

  test "settings updates merge with defaults and existing values" do
    user = sign_up("settings-update@example.com")
    other = sign_up("settings-update-other@example.com")

    Kv.set("user_settings_kv_#{user["id"]}", %{"appearance" => %{"theme" => "light"}})

    assert {:error, 403, _} =
             SettingsPayload.update_user_settings(user["id"], other["id"], %{"language" => "en"})

    assert {:ok, settings} =
             SettingsPayload.update_user_settings(user["id"], "me", %{
               "appearance" => %{"accentColor" => "pink"},
               "voiceVideo" => %{"streamFps" => 15}
             })

    assert settings["appearance"]["accentColor"] == "pink"
    assert settings["appearance"]["theme"] == "dark"
    assert settings["voiceVideo"]["streamFps"] == 15
    assert settings["language"] == "id"

    stored = Kv.get("user_settings_kv_#{user["id"]}")
    assert stored["appearance"]["accentColor"] == "pink"
    assert stored["voiceVideo"]["noiseSuppression"] == "krisp"
  end

  test "presence is tracked and invisible is hidden from others" do
    user = sign_up("presence-user@example.com")
    other = sign_up("presence-other@example.com")

    assert State.get_user_presence(user["id"], other["id"]).status == "online"

    State.set_user_presence_status(user["id"], "dnd")
    assert State.get_user_presence(user["id"], other["id"]).status == "dnd"

    State.set_user_presence_status(user["id"], "invisible")
    assert State.get_user_presence(user["id"], user["id"]).status == "invisible"
    assert State.get_user_presence(user["id"], other["id"]).status == "offline"
  end

  test "data export packages account, settings, sessions and billing" do
    user = sign_up("export-user@example.com")

    assert {:error, 401, _} = DataExport.export_user_data(nil)

    Kv.set("user_sessions_#{user["id"]}", [%{"id" => "sess_export", "isCurrent" => true}])
    Kv.set("user_authorized_apps_#{user["id"]}", [%{"id" => "oauth_github", "name" => "GitHub"}])

    assert {:ok, package, filename} = DataExport.export_user_data(user["id"])

    assert package["schemaVersion"] == "1.0"
    assert package["platform"] == "Anticeil"
    assert package["userId"] == user["id"]
    assert package["account"]["email"] == "export-user@example.com"
    assert package["account"]["presence"] == "online"
    assert is_map(package["settings"]["privacy"])
    assert is_map(package["settings"]["permissions"])
    assert package["sessions"] == [%{"id" => "sess_export", "isCurrent" => true}]
    assert hd(package["connectionsAndApps"]["authorizedApps"])["id"] == "oauth_github"
    assert is_map(package["billing"])
    assert filename =~ "anticeil-data-package-#{user["id"]}-"
  end

  test "sensitive export keys are stripped" do
    assert {:ok, sanitized} =
             DataExport.redact_export(%{
               "accessToken" => "rahasia",
               "password" => "rahasia",
               "api_key" => "rahasia",
               "user_id" => "u1",
               "keybind" => "Space",
               "name" => "Anticeil"
             })

    refute Map.has_key?(sanitized, "accessToken")
    refute Map.has_key?(sanitized, "password")
    assert sanitized["user_id"] == "u1"
    assert sanitized["keybind"] == "Space"
    assert sanitized["name"] == "Anticeil"
  end
end
