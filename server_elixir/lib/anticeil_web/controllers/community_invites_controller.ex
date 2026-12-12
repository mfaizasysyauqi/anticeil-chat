defmodule AnticeilChatApiWeb.CommunityInvitesController do
  use AnticeilChatApiWeb, :controller

  import AnticeilChatApiWeb.Helpers

  alias AnticeilChatApi.Core.{Db, Kv, Time, Users}
  alias AnticeilChatApi.Features.Community.Audit
  alias AnticeilChatApi.Features.Community.Moderation.Permissions

  def pause_invites_get(conn, %{"colonyId" => colony_id}) do
    key = "colony_security_pause_#{colony_id}"

    state =
      Kv.get(key, %{
        "isPaused" => false,
        "pauseDuration" => "2 hours",
        "pauseDMs" => false,
        "pausedUntil" => nil
      })

    state = if is_map(state), do: state, else: %{}

    if state["isPaused"] == true and state["pausedUntil"] != nil do
      expires_ms = Time.parse_ms(state["pausedUntil"])

      if expires_ms > 0 and System.system_time(:millisecond) >= expires_ms do
        cleared =
          state
          |> Map.put("isPaused", false)
          |> Map.put("pausedUntil", nil)
          |> Map.put("updatedAt", Time.now_iso())

        Kv.set(key, cleared)
        json(conn, cleared)
      else
        json(conn, state)
      end
    else
      json(conn, state)
    end
  end

  def pause_invites_post(conn, %{"colonyId" => colony_id} = body) do
    caller_id = principal_user_id(conn.assigns[:principal])

    case Permissions.assert_colony_moderation_permission(colony_id, caller_id, "manage_colony",
           require_2fa_check: true
         ) do
      {:error, error} ->
        conn |> put_status(error.status) |> json(%{error: error.error, message: error.message})

      {:ok, %{callerId: user_id}} ->
        is_paused = body["isPaused"] == true
        pause_duration = to_string(body["pauseDuration"] || "indefinite")

        hour_match = if is_paused, do: Regex.run(~r/^(\d+)\s*hour/i, pause_duration), else: nil

        paused_until =
          if is_paused and hour_match do
            [_, hours] = hour_match

            DateTime.utc_now()
            |> DateTime.add(String.to_integer(hours) * 3600, :second)
            |> Time.to_js_iso()
          end

        data = %{
          "isPaused" => is_paused,
          "pauseDuration" => pause_duration,
          "pauseDMs" => body["pauseDMs"] == true,
          "pausedUntil" => paused_until,
          "updatedBy" => user_id,
          "updatedAt" => Time.now_iso()
        }

        Kv.set("colony_security_pause_#{colony_id}", data)

        actor_profile = Users.get_db_user_profile(user_id)
        principal = conn.assigns[:principal] || %{}
        actor_name = (actor_profile && actor_profile.name) || principal["name"] || "Admin"

        Audit.record_colony_audit_log(%{
          hubId: colony_id,
          action: if(is_paused, do: "INVITES_PAUSED", else: "INVITES_RESUMED"),
          actorId: user_id,
          actorName: actor_name,
          targetName:
            if(is_paused, do: "Jeda (#{pause_duration})", else: "Undangan Diaktifkan Kembali"),
          details: %{
            "pauseDuration" => pause_duration,
            "pauseDMs" => data["pauseDMs"],
            "pausedUntil" => paused_until
          }
        })

        json(conn, data)
    end
  end

  def verify_domain(conn, %{"id" => id} = body) do
    caller_id = principal_user_id(conn.assigns[:principal])

    case Permissions.assert_colony_moderation_permission(id, caller_id, "manage_colony") do
      {:error, error} ->
        conn |> put_status(error.status) |> json(%{error: error.error, message: error.message})

      {:ok, %{callerId: user_id}} ->
        clean_domain =
          body["domain"]
          |> to_string()
          |> String.trim()
          |> String.downcase()
          |> String.replace(~r/^(https?:\/\/)?(www\.)?/, "")
          |> String.split("/")
          |> List.first()
          |> String.replace(~r/^@/, "")

        if clean_domain == "" or not String.contains?(clean_domain, ".") do
          conn
          |> put_status(400)
          |> json(%{
            success: false,
            domainVerified: false,
            message: "Format domain tidak valid (contoh: perusahaan.com)."
          })
        else
          do_verify_domain(conn, id, user_id, clean_domain)
        end
    end
  end

  defp do_verify_domain(conn, id, user_id, clean_domain) do
    existing_token =
      case Db.query(
             "SELECT domain_verification_token FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
             [id]
           ) do
        {:ok, [row | _]} -> row["domain_verification_token"] |> to_string() |> String.trim()
        _ -> ""
      end

    token =
      if existing_token == "",
        do: "anticeil-verify=#{String.slice(id, 0, 8)}",
        else: existing_token

    dns_matched =
      Enum.any?([clean_domain, "_anticeil.#{clean_domain}"], fn host ->
        case :inet_res.lookup(String.to_charlist(host), :in, :txt) do
          [] ->
            false

          records ->
            Enum.any?(records, fn record ->
              record
              |> List.wrap()
              |> Enum.map(&to_string/1)
              |> Enum.join("")
              |> String.contains?(token)
            end)
        end
      end)

    admin_email_domain_matched =
      if dns_matched do
        false
      else
        profile = Users.get_db_user_profile(user_id)
        principal = conn.assigns[:principal] || %{}

        resolved_email =
          (profile && profile.email) ||
            if(user_id != "default-user", do: principal["email"], else: "")

        user_domain =
          resolved_email
          |> to_string()
          |> String.split("@")
          |> List.last()
          |> String.downcase()
          |> String.trim()

        user_domain != "" and user_domain == clean_domain
      end

    if not dns_matched and not admin_email_domain_matched do
      conn
      |> put_status(400)
      |> json(%{
        success: false,
        domainVerified: false,
        token: token,
        message:
          "TXT record \"#{token}\" belum ditemukan pada DNS #{clean_domain} (dan email akun Anda bukan @#{clean_domain})."
      })
    else
      Db.query(
        """
        UPDATE anticeil_community_hubs
        SET domain_verified = true,
            domain_verification_token = $2,
            updated_at = NOW()
        WHERE id = $1
        """,
        [id, token]
      )

      colonies = Kv.get("community_colonies", [])

      if is_list(colonies) and colonies != [] do
        updated =
          Enum.map(colonies, fn colony ->
            if is_map(colony) and colony["id"] == id,
              do:
                colony
                |> Map.put("domainVerified", true)
                |> Map.put("domainVerificationToken", token),
              else: colony
          end)

        Kv.set("community_colonies", updated)
      end

      Kv.set("colony_domain_verified_#{id}", %{
        "domainVerified" => true,
        "domain" => clean_domain,
        "token" => token
      })

      json(conn, %{
        success: true,
        domainVerified: true,
        token: token,
        verifiedVia: if(dns_matched, do: "dns_txt", else: "org_admin_email")
      })
    end
  end

  def member_profile_get(conn, %{"colonyId" => colony_id}) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        json(
          conn,
          Kv.get("colony_member_profile_#{colony_id}_#{user_id}", %{
            "colonyId" => colony_id,
            "nickname" => "",
            "avatarUrl" => nil,
            "bannerUrl" => nil,
            "bannerColor" => "#5c4d44",
            "bio" => ""
          })
        )
    end
  end

  def member_profile_put(conn, %{"colonyId" => colony_id} = body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        key = "colony_member_profile_#{colony_id}_#{user_id}"
        existing = Kv.get(key, %{"colonyId" => colony_id})
        existing = if is_map(existing), do: existing, else: %{"colonyId" => colony_id}

        updated =
          existing
          |> Map.merge(body)
          |> Map.put("colonyId", colony_id)

        Kv.set(key, updated)
        json(conn, updated)
    end
  end
end
