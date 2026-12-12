defmodule AnticeilChatApiWeb.FamilyIntegrationTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Family.{Profile, Utils}
  alias AnticeilChatApi.Features.Users.Permissions.Settings

  setup do
    Profile.ensure_family_tables()

    Repo.query!(
      "TRUNCATE anticeil_family_profiles, anticeil_family_links, anticeil_family_shared_reports CASCADE"
    )

    :ok
  end

  test "family state for anonymous and fresh users" do
    anonymous = request(:get, "/v1/users/me/family")
    anonymous_body = json_body(anonymous)
    assert anonymous_body["myInviteCode"] == ""
    assert anonymous_body["teens"] == []
    assert anonymous_body["activeRestrictions"]["isSupervised"] == false

    session = sign_up("family-fresh@example.com")
    response = request(:get, "/v1/users/me/family", nil, session["token"])
    assert response.status == 200
    body = json_body(response)
    assert String.starts_with?(body["myInviteCode"], "ATC-")
    assert body["connections"] == []
    assert body["activeRestrictions"]["guardianCount"] == 0
  end

  test "connect, accept, controls, screen time and privacy clamp" do
    guardian = sign_up("guardian@example.com")
    teen = sign_up("teen@example.com")

    connect =
      request(
        :post,
        "/v1/users/me/family/connect",
        %{"username" => teen["email"], "role" => "teen"},
        guardian["token"]
      )

    assert connect.status == 200
    connect_body = json_body(connect)
    assert connect_body["success"] == true
    assert length(connect_body["pendingOutgoing"]) == 1
    link_id = hd(connect_body["pendingOutgoing"])["id"]

    respond =
      request(
        :post,
        "/v1/users/me/family/requests/#{link_id}/respond",
        %{"action" => "accept"},
        teen["token"]
      )

    assert respond.status == 200

    guardian_state = request(:get, "/v1/users/me/family", nil, guardian["token"]) |> json_body()
    assert length(guardian_state["teens"]) == 1
    assert hd(guardian_state["teens"])["targetUserId"] == teen["id"]

    teen_state = request(:get, "/api/v1/users/me/family", nil, teen["token"]) |> json_body()
    assert length(teen_state["guardians"]) == 1
    assert teen_state["activeRestrictions"]["isSupervised"] == true

    controls =
      request(
        :put,
        "/v1/users/me/family/controls/#{teen["id"]}",
        %{
          "screenTime" => %{
            "enabled" => true,
            "dailyLimitMinutes" => 60,
            "timezone" => "Asia/Jakarta"
          },
          "safeguards" => %{"blockMatureMedia" => true}
        },
        guardian["token"]
      )

    assert controls.status == 200
    assert json_body(controls)["success"] == true

    ping =
      request(:post, "/v1/users/me/family/screen-time/ping", %{"minutes" => 1}, teen["token"])

    assert ping.status == 200
    restrictions = json_body(ping)["activeRestrictions"]
    assert restrictions["usedMinutesToday"] == 1
    assert restrictions["dailyLimitMinutes"] == 60
    assert restrictions["isScreenTimeBlocked"] == false

    %{dayKey: day_key} = Utils.get_date_parts_in_timezone(DateTime.utc_now(), "Asia/Jakarta")
    AnticeilChatApi.Core.Kv.set("family_screentime_usage_#{teen["id"]}_#{day_key}", 60)

    blocked =
      request(:post, "/v1/users/me/family/screen-time/ping", %{"minutes" => 1}, teen["token"])

    blocked_restrictions = json_body(blocked)["activeRestrictions"]
    assert blocked_restrictions["isScreenTimeBlocked"] == true
    assert blocked_restrictions["usedMinutesToday"] == 60

    settings = Settings.get_user_privacy_and_activity_settings(teen["id"])
    assert settings.permissions.contentFilterSettings.mature.others == "block"
    assert settings.permissions.contentFilterSettings.mature.friends == "block"
  end

  test "activity, reports and digest are guardian-scoped" do
    guardian = sign_up("activity-guardian@example.com")
    teen = sign_up("activity-teen@example.com")
    outsider = sign_up("activity-outsider@example.com")

    connect =
      request(
        :post,
        "/v1/users/me/family/connect",
        %{"username" => teen["email"], "role" => "teen"},
        guardian["token"]
      )

    link_id = json_body(connect)["pendingOutgoing"] |> hd() |> Map.fetch!("id")

    request(
      :post,
      "/v1/users/me/family/requests/#{link_id}/respond",
      %{"action" => "accept"},
      teen["token"]
    )

    report =
      request(
        :post,
        "/v1/users/me/family/reports",
        %{"category" => "harassment", "targetSummary" => "Akun X", "reason" => "Spam berulang"},
        teen["token"]
      )

    assert report.status == 200
    assert json_body(report)["success"] == true

    activity =
      request(:get, "/v1/users/me/family/activity/#{teen["id"]}?days=7", nil, guardian["token"])

    assert activity.status == 200
    activity_body = json_body(activity)
    assert activity_body["ok"] == true
    assert activity_body["isGuardianView"] == true
    assert activity_body["member"]["id"] == teen["id"]
    assert activity_body["totals"]["sharedReportsCount"] == 1
    assert activity_body["controls"]["linkId"] == link_id

    denied = request(:get, "/v1/users/me/family/activity/#{teen["id"]}", nil, outsider["token"])
    assert denied.status == 403

    digest = request(:post, "/v1/users/me/family/digest/send", nil, guardian["token"])
    assert digest.status == 200
    digest_body = json_body(digest)
    assert digest_body["success"] == true
    assert length(digest_body["summaries"]) == 1
    assert digest_body["emailDispatched"] == false
  end

  test "settings update and invite code regeneration" do
    session = sign_up("family-settings@example.com")

    original =
      request(:get, "/v1/users/me/family", nil, session["token"])
      |> json_body()
      |> Map.fetch!("myInviteCode")

    regenerated =
      request(:post, "/v1/users/me/family/invite-code/regenerate", nil, session["token"])

    assert regenerated.status == 200
    assert json_body(regenerated)["myInviteCode"] != original

    updated =
      request(
        :put,
        "/v1/users/me/family/settings",
        %{"familyTabEnabled" => false, "familyEmailsEnabled" => false},
        session["token"]
      )

    assert updated.status == 200
    assert json_body(updated)["familyTabEnabled"] == false
    assert json_body(updated)["familyEmailsEnabled"] == false
  end
end
