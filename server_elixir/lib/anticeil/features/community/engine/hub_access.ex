defmodule Anticeil.Features.Community.Engine.HubAccess do
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Community.Engine.{Bootstrap, KvParity}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Moderation.Permissions

  @default_access %{
    "joinMethod" => "invite_only",
    "ageRestricted" => false,
    "rulesEnabled" => true,
    "rules" => [
      "Be civil and respectful to all members.",
      "No spamming, advertising, or self-promotion without permission.",
      "Keep discussions in relevant channels."
    ],
    "questions" => [
      "Kenapa Anda ingin bergabung dengan komunitas ini?",
      "Dari mana Anda mengetahui server kami?"
    ]
  }

  def default_access, do: @default_access

  def get_access(hub_id) do
    Bootstrap.ensure_tables()

    from_db =
      case Db.query("SELECT access_settings FROM anticeil_community_hubs WHERE id = $1 LIMIT 1", [
             hub_id
           ]) do
        {:ok, [row | _]} ->
          case parse_json(row["access_settings"], nil) do
            %{} = parsed ->
              questions =
                parsed["screeningQuestions"] || parsed["questions"] ||
                  @default_access["questions"]

              @default_access
              |> Map.merge(parsed)
              |> Map.put("questions", questions)
              |> Map.put("screeningQuestions", questions)

            _ ->
              nil
          end

        _ ->
          nil
      end

    if from_db do
      from_db
    else
      kv_access = Anticeil.Core.Kv.get("colony_access_#{hub_id}", nil)

      memory_access =
        Enum.find(State.get(:memory_hubs) || [], &(is_map(&1) and &1["id"] == hub_id))
        |> then(&(&1 && &1["accessSettings"]))

      case kv_access || memory_access do
        %{} = merged ->
          questions =
            merged["screeningQuestions"] || merged["questions"] || @default_access["questions"]

          @default_access
          |> Map.merge(merged)
          |> Map.put("questions", questions)
          |> Map.put("screeningQuestions", questions)

        _ ->
          Map.put(@default_access, "screeningQuestions", @default_access["questions"])
      end
    end
  rescue
    ArgumentError -> Map.put(@default_access, "screeningQuestions", @default_access["questions"])
  end

  def update_access(hub_id, body) do
    Bootstrap.ensure_tables()

    synced_questions = body["screeningQuestions"] || body["questions"]

    access_payload =
      body
      |> then(fn payload ->
        if synced_questions do
          payload
          |> Map.put("questions", synced_questions)
          |> Map.put("screeningQuestions", synced_questions)
        else
          payload
        end
      end)

    derived_public = access_payload["joinMethod"] == "discoverable"
    derived_visibility = if derived_public, do: "public", else: "private"

    Db.query(
      """
      UPDATE anticeil_community_hubs
      SET access_settings = $1, is_public = $2, visibility = $3, updated_at = NOW()
      WHERE id = $4
      """,
      [Jason.encode!(access_payload), derived_public, derived_visibility, hub_id]
    )

    State.update(:memory_hubs, fn hubs ->
      hubs = if is_list(hubs), do: hubs, else: []

      if Enum.any?(hubs, &(is_map(&1) and &1["id"] == hub_id)) do
        Enum.map(hubs, fn hub ->
          if is_map(hub) and hub["id"] == hub_id do
            hub
            |> Map.put("accessSettings", access_payload)
            |> Map.put("ageRestricted", access_payload["ageRestricted"] == true)
            |> Map.put("isPublic", derived_public)
            |> Map.put("visibility", derived_visibility)
          else
            hub
          end
        end)
      else
        hubs ++
          [
            %{
              "id" => hub_id,
              "name" => hub_id,
              "accessSettings" => access_payload,
              "ageRestricted" => access_payload["ageRestricted"] == true,
              "isPublic" => derived_public,
              "visibility" => derived_visibility
            }
          ]
      end
    end)

    Anticeil.Core.Kv.set("colony_access_#{hub_id}", access_payload)
    KvParity.persist_core_store_kv("hubs", State.get(:memory_hubs))

    {:ok,
     %{
       success: true,
       accessSettings: access_payload,
       isPublic: derived_public,
       visibility: derived_visibility
     }}
  end

  def list_applications(hub_id) do
    Bootstrap.ensure_tables()

    case Db.query(
           "SELECT * FROM anticeil_community_applications WHERE hub_id = $1 ORDER BY created_at DESC",
           [
             hub_id
           ]
         ) do
      {:ok, rows} ->
        Enum.map(rows, fn r ->
          %{
            "id" => r["id"],
            "hubId" => r["hub_id"],
            "userId" => r["user_id"],
            "userName" => r["user_name"],
            "userAvatar" => r["user_avatar"],
            "answers" => parse_json(r["answers"], %{}),
            "status" => r["status"],
            "createdAt" => Time.to_js_iso(r["created_at"])
          }
        end)

      _ ->
        KvParity.list_applications_kv(hub_id)
    end
  end

  def get_applications(caller_id, hub_id) do
    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "kick_members") do
      {:error, error} -> {:error, error.status, %{error: error.error, message: error.message}}
      {:ok, _} -> {:ok, list_applications(hub_id)}
    end
  end

  def create_application(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      user_name = body["userName"] || "Calon Anggota"
      user_avatar = body["userAvatar"] || nil
      answers = if is_map(body["answers"]), do: body["answers"], else: %{}
      app_id = "app_#{System.system_time(:millisecond)}_#{random_suffix()}"

      Db.query(
        """
        INSERT INTO anticeil_community_applications (id, hub_id, user_id, user_name, user_avatar, answers, status, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, 'pending', NOW(), NOW())
        """,
        [app_id, hub_id, caller_id, user_name, user_avatar, Jason.encode!(answers)]
      )

      app_item = %{
        "id" => app_id,
        "hubId" => hub_id,
        "userId" => caller_id,
        "userName" => user_name,
        "userAvatar" => user_avatar,
        "answers" => answers,
        "status" => "pending",
        "createdAt" => Time.now_iso()
      }

      KvParity.upsert_application_kv(hub_id, app_item)
      Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_APPLICATION_SUBMITTED", app_item)
      {:ok, %{success: true, application: app_item}}
    end
  end

  def approve_application(caller_id, hub_id, app_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "kick_members") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        applicant =
          case Db.query(
                 "SELECT * FROM anticeil_community_applications WHERE id = $1 AND hub_id = $2 LIMIT 1",
                 [
                   app_id,
                   hub_id
                 ]
               ) do
            {:ok, [row | _]} -> row
            _ -> nil
          end

        if applicant do
          Db.query(
            "UPDATE anticeil_community_applications SET status = $1, updated_at = NOW() WHERE id = $2",
            [
              "approved",
              app_id
            ]
          )

          Db.query(
            "INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (hub_id, user_id) DO NOTHING",
            [
              "mem_#{hub_id}_#{applicant["user_id"]}",
              hub_id,
              applicant["user_id"],
              "member",
              "Anggota"
            ]
          )

          Anticeil.Features.Community.Audit.action(
            caller_id,
            hub_id,
            "APPLICATION_APPROVED",
            applicant["user_name"] || app_id,
            %{"_targetId" => app_id, "appId" => app_id}
          )

          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_APPLICATION_RESOLVED", %{
            "hubId" => hub_id,
            "appId" => app_id,
            "status" => "approved"
          })

          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MEMBER_JOINED", %{
            "hubId" => hub_id,
            "userId" => applicant["user_id"]
          })

          {:ok, %{success: true, message: "Permohonan berhasil disetujui"}}
        else
          apps = KvParity.list_applications_kv(hub_id)
          applicant = Enum.find(apps, &(is_map(&1) and &1["id"] == app_id))

          if applicant do
            KvParity.upsert_application_kv(
              hub_id,
              applicant
              |> Map.put("status", "approved")
              |> Map.put("updatedAt", Time.now_iso())
            )

            State.update(:memory_hub_members, fn existing ->
              existing = if is_map(existing), do: existing, else: %{}
              members = Map.get(existing, hub_id, %{})
              Map.put(existing, hub_id, Map.put(members, applicant["userId"], "member"))
            end)

            KvParity.persist_core_store_kv("members", State.get(:memory_hub_members))

            Anticeil.Features.Community.Audit.action(
              caller_id,
              hub_id,
              "APPLICATION_APPROVED",
              applicant["userName"] || app_id,
              %{"_targetId" => app_id, "appId" => app_id}
            )

            {:ok, %{success: true, message: "Permohonan berhasil disetujui"}}
          else
            {:error, 404, %{success: false, message: "Permohonan tidak ditemukan"}}
          end
        end
    end
  end

  def reject_application(caller_id, hub_id, app_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "kick_members") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        Db.query(
          "UPDATE anticeil_community_applications SET status = $1, updated_at = NOW() WHERE id = $2",
          [
            "rejected",
            app_id
          ]
        )

        apps = KvParity.list_applications_kv(hub_id)
        applicant = Enum.find(apps, &(is_map(&1) and &1["id"] == app_id))

        if applicant do
          KvParity.upsert_application_kv(
            hub_id,
            applicant
            |> Map.put("status", "rejected")
            |> Map.put("updatedAt", Time.now_iso())
          )
        end

        Anticeil.Features.Community.Audit.action(
          caller_id,
          hub_id,
          "APPLICATION_REJECTED",
          (applicant && applicant["userName"]) || app_id,
          %{"_targetId" => app_id, "appId" => app_id}
        )

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_APPLICATION_RESOLVED", %{
          "hubId" => hub_id,
          "appId" => app_id,
          "status" => "rejected"
        })

        {:ok, %{success: true, message: "Permohonan berhasil ditolak"}}
    end
  end

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, fallback), do: value || fallback

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
