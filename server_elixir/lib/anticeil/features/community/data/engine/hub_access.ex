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

  def list_join_requests(hub_id) do
    Bootstrap.ensure_tables()

    case Db.query(
           "SELECT * FROM anticeil_community_join_requests WHERE hub_id = $1 ORDER BY created_at DESC",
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
        KvParity.list_join_requests_kv(hub_id)
    end
  end

  def get_join_requests(caller_id, hub_id) do
    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "kick_members") do
      {:error, error} -> {:error, error.status, %{error: error.error, message: error.message}}
      {:ok, _} -> {:ok, list_join_requests(hub_id)}
    end
  end

  def create_join_request(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      user_name = body["userName"] || "Calon Anggota"
      user_avatar = body["userAvatar"] || nil
      answers = if is_map(body["answers"]), do: body["answers"], else: %{}
      request_id = "app_#{System.system_time(:millisecond)}_#{random_suffix()}"

      Db.query(
        """
        INSERT INTO anticeil_community_join_requests (id, hub_id, user_id, user_name, user_avatar, answers, status, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, 'pending', NOW(), NOW())
        """,
        [request_id, hub_id, caller_id, user_name, user_avatar, Jason.encode!(answers)]
      )

      request_item = %{
        "id" => request_id,
        "hubId" => hub_id,
        "userId" => caller_id,
        "userName" => user_name,
        "userAvatar" => user_avatar,
        "answers" => answers,
        "status" => "pending",
        "createdAt" => Time.now_iso()
      }

      KvParity.upsert_join_request_kv(hub_id, request_item)
      Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_JOIN_REQUEST_SUBMITTED", request_item)
      {:ok, %{success: true, joinRequest: request_item, application: request_item}}
    end
  end

  def approve_join_request(caller_id, hub_id, request_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "kick_members") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        requester =
          case Db.query(
                 "SELECT * FROM anticeil_community_join_requests WHERE id = $1 AND hub_id = $2 LIMIT 1",
                 [
                   request_id,
                   hub_id
                 ]
               ) do
            {:ok, [row | _]} -> row
            _ -> nil
          end

        if requester do
          Db.query(
            "UPDATE anticeil_community_join_requests SET status = $1, updated_at = NOW() WHERE id = $2",
            [
              "approved",
              request_id
            ]
          )

          Db.query(
            "INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (hub_id, user_id) DO NOTHING",
            [
              "mem_#{hub_id}_#{requester["user_id"]}",
              hub_id,
              requester["user_id"],
              "member",
              "Anggota"
            ]
          )

          Anticeil.Features.Community.Audit.action(
            caller_id,
            hub_id,
            "JOIN_REQUEST_APPROVED",
            requester["user_name"] || request_id,
            %{"_targetId" => request_id, "appId" => request_id}
          )

          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_JOIN_REQUEST_RESOLVED", %{
            "hubId" => hub_id,
            "appId" => request_id,
            "status" => "approved"
          })

          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MEMBER_JOINED", %{
            "hubId" => hub_id,
            "userId" => requester["user_id"]
          })

          {:ok, %{success: true, message: "Permohonan berhasil disetujui"}}
        else
          requests = KvParity.list_join_requests_kv(hub_id)
          requester = Enum.find(requests, &(is_map(&1) and &1["id"] == request_id))

          if requester do
            KvParity.upsert_join_request_kv(
              hub_id,
              requester
              |> Map.put("status", "approved")
              |> Map.put("updatedAt", Time.now_iso())
            )

            State.update(:memory_hub_members, fn existing ->
              existing = if is_map(existing), do: existing, else: %{}
              members = Map.get(existing, hub_id, %{})
              Map.put(existing, hub_id, Map.put(members, requester["userId"], "member"))
            end)

            KvParity.persist_core_store_kv("members", State.get(:memory_hub_members))

            Anticeil.Features.Community.Audit.action(
              caller_id,
              hub_id,
              "JOIN_REQUEST_APPROVED",
              requester["userName"] || request_id,
              %{"_targetId" => request_id, "appId" => request_id}
            )

            {:ok, %{success: true, message: "Permohonan berhasil disetujui"}}
          else
            {:error, 404, %{success: false, message: "Permohonan tidak ditemukan"}}
          end
        end
    end
  end

  def reject_join_request(caller_id, hub_id, request_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "kick_members") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        Db.query(
          "UPDATE anticeil_community_join_requests SET status = $1, updated_at = NOW() WHERE id = $2",
          [
            "rejected",
            request_id
          ]
        )

        requests = KvParity.list_join_requests_kv(hub_id)
        requester = Enum.find(requests, &(is_map(&1) and &1["id"] == request_id))

        if requester do
          KvParity.upsert_join_request_kv(
            hub_id,
            requester
            |> Map.put("status", "rejected")
            |> Map.put("updatedAt", Time.now_iso())
          )
        end

        Anticeil.Features.Community.Audit.action(
          caller_id,
          hub_id,
          "JOIN_REQUEST_REJECTED",
          (requester && requester["userName"]) || request_id,
          %{"_targetId" => request_id, "appId" => request_id}
        )

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_JOIN_REQUEST_RESOLVED", %{
          "hubId" => hub_id,
          "appId" => request_id,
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
