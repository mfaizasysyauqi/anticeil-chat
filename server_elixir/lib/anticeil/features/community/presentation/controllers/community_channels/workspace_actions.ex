defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityChannels.WorkspaceActions do
  import AnticeilWeb.Helpers
  import Anticeil.Features.Community.Presentation.Controllers.CommunityChannels.Support
  alias Anticeil.Core.Db
  alias Anticeil.Core.Kv
  alias Anticeil.Core.Time
  alias Anticeil.Core.Users
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Features.Community.Engine.Purge
  alias Anticeil.Features.Community.Moderation.Permissions

  use AnticeilWeb, :controller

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

          Purge.maybe_purge_empty_hub(hub_id)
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
end
