defmodule AnticeilChatApiWeb.CommunityChannelsController do
  use AnticeilChatApiWeb, :controller

  import AnticeilChatApiWeb.Helpers

  alias AnticeilChatApi.Core.{Db, Kv, Time, Users}
  alias AnticeilChatApi.Features.Community.Audit
  alias AnticeilChatApi.Features.Community.Moderation.{Messages, Permissions}

  def update_thread(conn, %{"channelId" => channel_id, "threadId" => thread_id} = body) do
    with_channel_user(conn, channel_id, fn user_id, conn, access ->
      key = "colony_threads_#{channel_id}"
      list = Kv.get(key, [])
      list = if is_list(list), do: list, else: []
      target = Enum.find(list, &(is_map(&1) and &1["id"] == thread_id))

      is_author =
        is_map(target) and target["authorId"] != nil and to_string(target["authorId"]) == user_id

      if not is_author and access[:hubId] do
        case Permissions.assert_colony_moderation_permission(
               access.hubId,
               user_id,
               "manage_messages"
             ) do
          {:error, error} ->
            conn
            |> put_status(error.status)
            |> json(%{error: error.error, message: error.message})

          {:ok, _} ->
            apply_thread_update(conn, key, list, thread_id, body)
        end
      else
        apply_thread_update(conn, key, list, thread_id, body)
      end
    end)
  end

  defp apply_thread_update(conn, key, list, thread_id, body) do
    next_title = body["title"] || body["name"]
    next_content = body["content"] || body["description"]

    Db.query(
      "UPDATE anticeil_community_threads SET title = COALESCE($1, title), content = COALESCE($2, content), is_locked = COALESCE($3, is_locked), updated_at = NOW() WHERE id = $4",
      [
        next_title,
        next_content,
        if(is_boolean(body["isLocked"]), do: body["isLocked"], else: nil),
        thread_id
      ]
    )

    updated =
      Enum.map(list, fn thread ->
        if is_map(thread) and thread["id"] == thread_id do
          thread
          |> Map.merge(body)
          |> then(fn t ->
            if next_title,
              do: t |> Map.put("title", next_title) |> Map.put("name", next_title),
              else: t
          end)
          |> then(fn t ->
            if next_content,
              do: t |> Map.put("content", next_content) |> Map.put("description", next_content),
              else: t
          end)
        else
          thread
        end
      end)

    Kv.set(key, updated)

    json(
      conn,
      Enum.find(updated, &(is_map(&1) and &1["id"] == thread_id)) ||
        Map.merge(%{"success" => true, "id" => thread_id}, body)
    )
  end

  def delete_thread(conn, %{"channelId" => channel_id, "threadId" => thread_id}) do
    with_channel_user(conn, channel_id, fn user_id, conn, access ->
      key = "colony_threads_#{channel_id}"
      list = Kv.get(key, [])
      list = if is_list(list), do: list, else: []
      target = Enum.find(list, &(is_map(&1) and &1["id"] == thread_id))

      is_author =
        is_map(target) and target["authorId"] != nil and to_string(target["authorId"]) == user_id

      permitted =
        if not is_author and access[:hubId] do
          match?(
            {:ok, _},
            Permissions.assert_colony_moderation_permission(
              access.hubId,
              user_id,
              "manage_messages"
            )
          )
        else
          true
        end

      if permitted do
        Db.query("DELETE FROM anticeil_community_messages WHERE channel_id = $1", [thread_id])
        Db.query("DELETE FROM anticeil_community_threads WHERE id = $1", [thread_id])
        Kv.set(key, Enum.reject(list, &(is_map(&1) and &1["id"] == thread_id)))
        json(conn, %{success: true, id: thread_id})
      else
        case Permissions.assert_colony_moderation_permission(
               access.hubId,
               user_id,
               "manage_messages"
             ) do
          {:error, error} ->
            conn
            |> put_status(error.status)
            |> json(%{error: error.error, message: error.message})

          {:ok, _} ->
            json(conn, %{success: false})
        end
      end
    end)
  end

  def get_stage(conn, %{"channelId" => channel_id}) do
    with_channel_user(conn, channel_id, fn _user_id, conn, _access ->
      json(conn, Kv.get("colony_stage_#{channel_id}", default_stage(channel_id)))
    end)
  end

  def stage_start(conn, %{"channelId" => channel_id} = body) do
    with_stage_manager(conn, channel_id, fn conn ->
      current = Kv.get("colony_stage_#{channel_id}", default_stage(channel_id))
      current = if is_map(current), do: current, else: default_stage(channel_id)

      updated =
        current
        |> Map.put("status", "live")
        |> Map.put("topic", body["topic"] || current["topic"] || "Stage Discussion")
        |> Map.put("speakers", body["speakers"] || current["speakers"] || [])
        |> Map.put("audience", body["audience"] || current["audience"] || [])
        |> Map.put("startedAt", Time.now_iso())

      Kv.set("colony_stage_#{channel_id}", updated)
      json(conn, updated)
    end)
  end

  def stage_end(conn, %{"channelId" => channel_id}) do
    with_stage_manager(conn, channel_id, fn conn ->
      current = Kv.get("colony_stage_#{channel_id}", default_stage(channel_id))
      current = if is_map(current), do: current, else: default_stage(channel_id)

      updated =
        current
        |> Map.put("status", "waiting")
        |> Map.put("endedAt", Time.now_iso())

      Kv.set("colony_stage_#{channel_id}", updated)
      json(conn, updated)
    end)
  end

  def stage_topic(conn, %{"channelId" => channel_id} = body) do
    with_stage_manager(conn, channel_id, fn conn ->
      current = Kv.get("colony_stage_#{channel_id}", default_stage(channel_id))
      current = if is_map(current), do: current, else: default_stage(channel_id)

      updated = Map.put(current, "topic", body["topic"] || "")
      Kv.set("colony_stage_#{channel_id}", updated)
      json(conn, updated)
    end)
  end

  def stage_hand_raise(conn, %{"channelId" => channel_id} = body) do
    with_channel_user(conn, channel_id, fn user_id, conn, _access ->
      current = Kv.get("colony_stage_#{channel_id}", default_stage(channel_id))
      current = if is_map(current), do: current, else: default_stage(channel_id)
      is_raised = body["isHandRaised"] == true

      updated_audience =
        if(is_list(current["audience"]), do: current["audience"], else: [])
        |> Enum.map(fn entry ->
          if is_map(entry) and entry["id"] == user_id,
            do: Map.put(entry, "isHandRaised", is_raised),
            else: entry
        end)

      updated = Map.put(current, "audience", updated_audience)
      Kv.set("colony_stage_#{channel_id}", updated)
      json(conn, updated)
    end)
  end

  def get_kanban(conn, %{"channelId" => channel_id}) do
    with_channel_user(conn, channel_id, fn _user_id, conn, _access ->
      cards = Kv.get("channel_kanban_#{channel_id}", [])
      json(conn, %{channelId: channel_id, cards: if(is_list(cards), do: cards, else: [])})
    end)
  end

  def put_kanban(conn, %{"channelId" => channel_id} = body) do
    with_channel_user(conn, channel_id, fn _user_id, conn, _access ->
      cards =
        cond do
          is_list(body["cards"]) -> body["cards"]
          is_list(body["_json"]) -> body["_json"]
          true -> []
        end

      Kv.set("channel_kanban_#{channel_id}", cards)
      json(conn, %{success: true, channelId: channel_id, cards: cards})
    end)
  end

  def get_note(conn, %{"targetUserId" => target_user_id}) do
    with_user(conn, fn me, conn ->
      saved = Kv.get("user_note_#{me}_#{target_user_id}", %{"note" => ""})
      saved = if is_map(saved), do: saved, else: %{}

      json(conn, %{
        targetUserId: target_user_id,
        note: saved["note"] || "",
        updatedAt: saved["updatedAt"] || nil
      })
    end)
  end

  def put_note(conn, %{"targetUserId" => target_user_id} = body) do
    with_user(conn, fn me, conn ->
      note = (body["note"] || "") |> to_string() |> String.slice(0, 500)

      payload = %{
        "targetUserId" => target_user_id,
        "note" => note,
        "updatedAt" => Time.now_iso()
      }

      Kv.set("user_note_#{me}_#{target_user_id}", payload)
      json(conn, Map.merge(%{"success" => true}, payload))
    end)
  end

  def update_nickname(conn, %{"hubId" => hub_id, "userId" => user_id} = body) do
    caller_id = principal_user_id(conn.assigns[:principal])

    if caller_id in ["", "default-user"] do
      conn |> put_status(401) |> json(%{error: "Unauthorized"})
    else
      permitted =
        if user_id == caller_id do
          true
        else
          match?(
            {:ok, _},
            Permissions.assert_colony_moderation_permission(hub_id, caller_id, "kick_members")
          )
        end

      if not permitted do
        case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "kick_members") do
          {:error, error} ->
            conn
            |> put_status(error.status)
            |> json(%{error: error.error, message: error.message})

          {:ok, _} ->
            conn |> put_status(403) |> json(%{error: "FORBIDDEN"})
        end
      else
        nickname = (body["nickname"] || "") |> to_string() |> String.trim() |> String.slice(0, 64)

        Db.query(
          "UPDATE anticeil_community_members SET nickname = $1 WHERE hub_id = $2 AND user_id = $3",
          [
            if(nickname == "", do: nil, else: nickname),
            hub_id,
            user_id
          ]
        )

        profile_key = "colony_member_profile_#{hub_id}_#{user_id}"
        existing = Kv.get(profile_key, %{})
        existing = if is_map(existing), do: existing, else: %{}

        Kv.set(
          profile_key,
          existing
          |> Map.put("nickname", if(nickname == "", do: nil, else: nickname))
          |> Map.put("updatedAt", Time.now_iso())
        )

        actor_profile = Users.get_db_user_profile(caller_id)
        principal = conn.assigns[:principal] || %{}

        Audit.record_colony_audit_log(%{
          hubId: hub_id,
          action: "MEMBER_NICKNAME_UPDATE",
          actorId: caller_id,
          actorName: (actor_profile && actor_profile.name) || principal["name"] || caller_id,
          targetId: user_id,
          targetName: if(nickname == "", do: user_id, else: nickname),
          details: %{"nickname" => if(nickname == "", do: "(dihapus)", else: nickname)}
        })

        json(conn, %{success: true, hubId: hub_id, userId: user_id, nickname: nickname})
      end
    end
  end

  def prune_members(conn, %{"hubId" => hub_id} = body) do
    caller_id = principal_user_id(conn.assigns[:principal])

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "kick_members",
           require_2fa_check: true
         ) do
      {:error, error} ->
        conn |> put_status(error.status) |> json(%{error: error.error, message: error.message})

      {:ok, %{callerId: caller_id}} ->
        days = body |> Map.get("days", 7) |> to_number() |> max(1) |> min(90)
        dry_run = body["dryRun"] == true
        role_filter = if is_list(body["roleIds"]), do: body["roleIds"], else: []
        cutoff = DateTime.utc_now() |> DateTime.add(-round(days * 86_400), :second)

        candidate_ids =
          case Db.query(
                 """
                 SELECT user_id, role, joined_at FROM anticeil_community_members
                 WHERE hub_id = $1 AND role != 'owner' AND joined_at < $2
                 """,
                 [hub_id, cutoff]
               ) do
            {:ok, rows} ->
              rows
              |> Enum.filter(&(role_filter == [] or &1["role"] in role_filter))
              |> Enum.map(&to_string(&1["user_id"]))

            _ ->
              []
          end

        kv_mem = Kv.get("colony_members_kv", %{})
        kv_mem = if is_map(kv_mem), do: kv_mem, else: %{}
        mem_entries = (is_map(kv_mem[hub_id]) && kv_mem[hub_id]) || %{}

        candidate_ids =
          if candidate_ids == [] do
            mem_entries
            |> Enum.filter(fn {uid, role} ->
              role != "owner" and uid != caller_id and (role_filter == [] or role in role_filter)
            end)
            |> Enum.map(&elem(&1, 0))
          else
            candidate_ids
          end

        if not dry_run and candidate_ids != [] do
          Db.query(
            "DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = ANY($2::varchar[]) AND role != $3",
            [hub_id, candidate_ids, "owner"]
          )

          if is_map(kv_mem[hub_id]) do
            next_members = Map.drop(kv_mem[hub_id], candidate_ids)
            Kv.set("colony_members_kv", Map.put(kv_mem, hub_id, next_members))
          end

          actor_profile = Users.get_db_user_profile(caller_id)
          principal = conn.assigns[:principal] || %{}

          Audit.record_colony_audit_log(%{
            hubId: hub_id,
            action: "MEMBER_PRUNE",
            actorId: caller_id,
            actorName: (actor_profile && actor_profile.name) || principal["name"] || caller_id,
            targetName: "#{length(candidate_ids)} anggota",
            details: %{
              "days" => days,
              "prunedCount" => length(candidate_ids),
              "prunedUserIds" => candidate_ids
            }
          })
        end

        json(conn, %{
          success: true,
          dryRun: dry_run,
          days: days,
          prunedCount: length(candidate_ids),
          prunedUserIds: candidate_ids
        })
    end
  end

  def update_webhook(conn, %{"colonyId" => colony_id, "webhookId" => webhook_id} = body) do
    with_colony_manager(conn, colony_id, fn _caller_id, conn ->
      updates =
        %{}
        |> then(fn u ->
          if Map.has_key?(body, "avatarUrl"),
            do: Map.put(u, :avatarUrl, body["avatarUrl"]),
            else: u
        end)
        |> then(fn u ->
          if Map.has_key?(body, "name"), do: Map.put(u, :name, body["name"]), else: u
        end)
        |> then(fn u ->
          if Map.has_key?(body, "channelId"),
            do: Map.put(u, :channelId, body["channelId"]),
            else: u
        end)
        |> then(fn u ->
          if Map.has_key?(body, "enabled"), do: Map.put(u, :enabled, body["enabled"]), else: u
        end)

      actor_name = (conn.assigns[:principal] || %{})["name"] || "Admin"

      updated =
        AnticeilChatApi.Features.Community.Webhooks.update_colony_webhook(%{
          colonyId: colony_id,
          webhookId: webhook_id,
          updates: updates,
          actorName: actor_name
        })

      if updated do
        json(conn, updated)
      else
        conn |> put_status(404) |> json(%{error: "Webhook tidak ditemukan."})
      end
    end)
  end

  def regenerate_webhook_token(conn, %{"colonyId" => colony_id, "webhookId" => webhook_id}) do
    with_colony_manager(conn, colony_id, fn _caller_id, conn ->
      actor_name = (conn.assigns[:principal] || %{})["name"] || "Admin"

      updated =
        AnticeilChatApi.Features.Community.Webhooks.regenerate_webhook_token(%{
          colonyId: colony_id,
          webhookId: webhook_id,
          actorName: actor_name
        })

      if updated do
        json(conn, updated)
      else
        conn |> put_status(404) |> json(%{error: "Webhook tidak ditemukan."})
      end
    end)
  end

  defp with_colony_manager(conn, colony_id, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, caller_id, conn} ->
        case Permissions.assert_colony_moderation_permission(
               colony_id,
               caller_id,
               "manage_colony"
             ) do
          {:error, error} ->
            conn
            |> put_status(error.status)
            |> json(%{error: error.error, message: error.message})

          {:ok, _} ->
            fun.(caller_id, conn)
        end
    end
  end

  defp with_user(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end

  defp with_channel_user(conn, channel_id, fun) do
    with_user(conn, fn user_id, conn ->
      access = Messages.verify_channel_access(user_id, channel_id)

      if access.ok do
        fun.(user_id, conn, access)
      else
        conn
        |> put_status(access[:status] || 403)
        |> json(%{error: access[:error], message: access[:message]})
      end
    end)
  end

  defp with_stage_manager(conn, channel_id, fun) do
    with_channel_user(conn, channel_id, fn user_id, conn, access ->
      permitted =
        if access[:hubId] do
          case Permissions.assert_colony_moderation_permission(
                 access.hubId,
                 user_id,
                 "manage_messages"
               ) do
            {:ok, _} -> :ok
            {:error, error} -> {:error, error}
          end
        else
          :ok
        end

      case permitted do
        :ok ->
          fun.(conn)

        {:error, error} ->
          conn |> put_status(error.status) |> json(%{error: error.error, message: error.message})
      end
    end)
  end

  defp default_stage(channel_id) do
    %{
      "channelId" => channel_id,
      "status" => "waiting",
      "topic" => "",
      "speakers" => [],
      "audience" => []
    }
  end

  defp to_number(value) when is_number(value), do: value

  defp to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 7
    end
  end

  defp to_number(_), do: 7
end
