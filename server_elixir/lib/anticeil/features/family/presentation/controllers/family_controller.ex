defmodule Anticeil.Features.Family.Presentation.Controllers.FamilyController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Family.{
    Connections,
    Digest,
    Profile,
    Reports,
    ScreenTime,
    State
  }

  def state(conn, _params) do
    case principal_user_id(conn.assigns[:principal]) do
      user_id when user_id in ["", "default-user", "anonymous"] ->
        json(conn, default_state())

      user_id ->
        json(conn, State.format_family_state_for_user(user_id))
    end
  end

  def regenerate_invite_code(conn, _params) do
    with_user(conn, fn user_id, conn ->
      Profile.regenerate_family_invite_code(user_id)
      state = State.format_family_state_for_user(user_id)
      json(conn, Map.merge(%{success: true}, state))
    end)
  end

  def connect(conn, body) do
    body =
      Anticeil.Features.Family.Presentation.Validators.FamilyRequestValidator.validate_connect(
        body
      )

    with_user(conn, fn user_id, conn ->
      username = body["username"] || body["name"]
      invite_code = body["inviteCode"]
      role = if body["role"] == "guardian", do: "guardian", else: "teen"

      if String.trim(to_string(username || "")) == "" and
           String.trim(to_string(invite_code || "")) == "" do
        conn
        |> put_status(400)
        |> json(%{error: "INVALID_INPUT", message: "Username atau kode pairing wajib diisi."})
      else
        result =
          Connections.initiate_family_connection(%{
            callerId: user_id,
            username: username,
            inviteCode: invite_code,
            role: role
          })

        if result.ok do
          state = State.format_family_state_for_user(user_id)

          json(
            conn,
            Map.merge(
              %{success: true, autoAccepted: result.autoAccepted == true, link: result[:link]},
              state
            )
          )
        else
          conn
          |> put_status(result[:status] || 400)
          |> json(%{error: "CONNECT_FAILED", message: result[:error]})
        end
      end
    end)
  end

  def respond(conn, %{"linkId" => link_id} = body) do
    with_user(conn, fn user_id, conn ->
      action = body["action"]

      if action not in ["accept", "decline", "cancel"] do
        conn
        |> put_status(400)
        |> json(%{error: "INVALID_ACTION", message: "Aksi harus accept, decline, atau cancel."})
      else
        result =
          Connections.respond_to_family_request(%{
            callerId: user_id,
            linkId: link_id,
            action: action
          })

        if result.ok do
          state = State.format_family_state_for_user(user_id)
          json(conn, Map.merge(%{success: true}, state))
        else
          conn
          |> put_status(result[:status] || 400)
          |> json(%{error: "RESPOND_FAILED", message: result[:error]})
        end
      end
    end)
  end

  def update_settings(conn, body) do
    with_user(conn, fn user_id, conn ->
      patch =
        %{}
        |> then(fn p ->
          if is_boolean(body["familyTabEnabled"]),
            do: Map.put(p, :familyTabEnabled, body["familyTabEnabled"]),
            else: p
        end)
        |> then(fn p ->
          if is_boolean(body["familyEmailsEnabled"]),
            do: Map.put(p, :familyEmailsEnabled, body["familyEmailsEnabled"]),
            else: p
        end)

      Profile.update_family_profile_settings(user_id, patch)
      state = State.format_family_state_for_user(user_id)
      json(conn, Map.merge(%{success: true}, state))
    end)
  end

  def remove_connection(conn, %{"connectionId" => connection_id}) do
    with_user(conn, fn user_id, conn ->
      result =
        Connections.remove_family_connection(%{callerId: user_id, connectionId: connection_id})

      if result.ok do
        state = State.format_family_state_for_user(user_id)
        json(conn, Map.merge(%{success: true, id: connection_id}, state))
      else
        conn |> put_status(404) |> json(%{error: "NOT_FOUND", message: result[:error]})
      end
    end)
  end

  def activity(conn, %{"memberId" => member_id} = params) do
    with_user(conn, fn user_id, conn ->
      resolved_member = if member_id == "me", do: user_id, else: member_id
      days = params["days"] |> to_string() |> parse_number(7)

      result =
        Reports.Activity.get_family_member_activity(%{
          callerId: user_id,
          targetMemberId: resolved_member,
          days: days
        })

      if result.ok do
        json(conn, result)
      else
        conn
        |> put_status(result[:status] || 403)
        |> json(%{error: "FORBIDDEN", message: result[:error]})
      end
    end)
  end

  def controls(conn, %{"teenId" => teen_id} = body) do
    with_user(conn, fn user_id, conn ->
      result =
        Connections.update_teen_controls_by_guardian(%{
          guardianId: user_id,
          teenId: teen_id,
          screenTime: body["screenTime"],
          spendingCap: body["spendingCap"],
          safeguards: body["safeguards"]
        })

      if result.ok do
        state = State.format_family_state_for_user(user_id)
        json(conn, Map.merge(%{success: true, link: result.link}, state))
      else
        conn
        |> put_status(result[:status] || 403)
        |> json(%{error: "CONTROLS_UPDATE_FAILED", message: result[:error]})
      end
    end)
  end

  def screen_time_ping(conn, body) do
    with_user(conn, fn user_id, conn ->
      delta =
        body["minutes"]
        |> to_string()
        |> parse_number(1)
        |> min(5)
        |> max(0)

      active_restrictions = ScreenTime.increment_today_screen_time_minutes(user_id, delta)
      json(conn, %{success: true, activeRestrictions: active_restrictions})
    end)
  end

  def create_report(conn, body) do
    with_user(conn, fn user_id, conn ->
      target_summary = body["targetSummary"] |> to_string() |> String.trim()
      reason = body["reason"] |> to_string() |> String.trim()

      if target_summary == "" or reason == "" do
        conn
        |> put_status(400)
        |> json(%{error: "INVALID_REPORT", message: "Subjek dan alasan laporan wajib diisi."})
      else
        report =
          Reports.Shared.create_shared_safety_report(%{
            teenId: user_id,
            category: body["category"] || "other",
            targetSummary: target_summary,
            reason: reason,
            shareWithGuardian: body["shareWithGuardian"] != false
          })

        json(conn, %{success: true, report: report})
      end
    end)
  end

  def send_digest(conn, _params) do
    with_user(conn, fn user_id, conn ->
      json(conn, Digest.generate_and_dispatch_weekly_digest(user_id))
    end)
  end

  defp with_user(conn, fun) do
    user_id = principal_user_id(conn.assigns[:principal])

    if user_id in ["", "default-user", "anonymous"] do
      conn
      |> put_status(401)
      |> json(%{
        error: "UNAUTHORIZED",
        message: "Masuk diperlukan untuk mengakses Family Center."
      })
    else
      fun.(user_id, conn)
    end
  end

  defp parse_number(value, default) do
    case Float.parse(to_string(value)) do
      {number, _} -> number
      :error -> default
    end
  end

  defp default_state do
    %{
      myInviteCode: "",
      familyTabEnabled: true,
      familyEmailsEnabled: true,
      lastDigestSentAt: nil,
      teens: [],
      guardians: [],
      connections: [],
      pendingIncoming: [],
      pendingOutgoing: [],
      activeRestrictions: %{
        isSupervised: false,
        guardianCount: 0,
        isScreenTimeBlocked: false,
        screenTimeReason: nil,
        screenTimeUnlockLabel: nil,
        usedMinutesToday: 0,
        dailyLimitMinutes: nil,
        bedtimeRange: nil,
        blockedByGuardianName: nil,
        spendingCap: %{
          enabled: false,
          monthlyCapIdr: nil,
          monthlySpentIdr: 0,
          remainingCapIdr: nil
        },
        enforcedSafeguards: %{
          lockSensitiveFilters: false,
          blockMatureMedia: false,
          blockGraphicMedia: false,
          restrictDmsToFriendsOnly: false,
          restrictFriendRequests: false,
          blockAgeRestrictedCommands: false,
          blockNsfwColonies: false
        }
      }
    }
  end
end
