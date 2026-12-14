defmodule Anticeil.Features.Community.Engine.ModerationActions.Bans do
  alias Anticeil.Features.Community.Engine.Bootstrap
  alias Anticeil.Features.Community.Engine.ModerationActions.Support
  alias Anticeil.Features.Community.Engine.Purge
  alias Anticeil.Core.Db
  alias Anticeil.Core.Time
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Features.Community.Engine.Users
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Moderation.Permissions

  def get_bans(caller_id, hub_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "ban_members") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        case Db.query(
               "SELECT * FROM anticeil_community_bans WHERE hub_id = $1 ORDER BY created_at DESC",
               [hub_id]
             ) do
          {:ok, rows} ->
            {:ok,
             Enum.map(rows, fn r ->
               %{
                 "id" => r["id"],
                 "hubId" => r["hub_id"],
                 "userId" => r["user_id"],
                 "userName" => r["user_name"] || "Pengguna",
                 "userEmail" => r["user_email"] || "",
                 "reason" => r["reason"] || "",
                 "bannedByName" => r["banned_by_name"] || "Admin",
                 "createdAt" => Time.to_js_iso(r["created_at"])
               }
             end)}

          _ ->
            memory_bans = (State.get(:memory_bans) || %{})[hub_id] || []
            {:ok, memory_bans}
        end
    end
  end

  def create_ban(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()
    user_id = body["userId"]

    if user_id in [nil, ""] do
      {:error, 400, %{message: "User ID is required"}}
    else
      case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "ban_members",
             target_user_id: user_id,
             require_2fa_check: true
           ) do
        {:error, error} ->
          {:error, error.status, %{error: error.error, message: error.message}}

        {:ok, _} ->
          reason = body["reason"] || "Melanggar aturan komunitas"
          actor_name = Users.get_profile(caller_id)["name"] || "Admin"
          target_display = body["userName"] || Users.resolve_member_display_name(user_id)
          id = "ban_#{System.system_time(:millisecond)}_#{Support.random_suffix()}"

          clean_days =
            body |> Map.get("deleteMessageDays", 0) |> Support.to_int() |> max(0) |> min(7)

          now_iso = Time.now_iso()

          ban = %{
            "id" => id,
            "hubId" => hub_id,
            "userId" => user_id,
            "userName" => target_display,
            "userEmail" => body["userEmail"] || "",
            "reason" => reason,
            "bannedByName" => actor_name,
            "deleteMessageDays" => clean_days,
            "createdAt" => now_iso
          }

          Db.query(
            """
            INSERT INTO anticeil_community_bans (id, hub_id, user_id, user_name, user_email, reason, banned_by_name, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            ON CONFLICT (hub_id, user_id) DO UPDATE SET reason = $6
            """,
            [
              id,
              hub_id,
              user_id,
              ban["userName"],
              ban["userEmail"],
              reason,
              actor_name,
              DateTime.utc_now()
            ]
          )

          Db.query("DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2", [
            hub_id,
            user_id
          ])

          State.update(:memory_bans, fn bans ->
            bans = if is_map(bans), do: bans, else: %{}
            list = Map.get(bans, hub_id, [])

            Map.put(bans, hub_id, [
              ban | Enum.reject(list, &(is_map(&1) and &1["userId"] == user_id))
            ])
          end)

          State.update(:memory_hub_members, fn members ->
            members = if is_map(members), do: members, else: %{}
            hub_members = Map.get(members, hub_id, %{})
            Map.put(members, hub_id, Map.delete(hub_members, user_id))
          end)

          Support.persist_store("members", State.get(:memory_hub_members))
          Support.persist_store("bans", State.get(:memory_bans))

          deleted_count =
            if clean_days > 0 do
              Support.delete_user_messages_in_hub(hub_id, user_id, clean_days)
            else
              0
            end

          Audit.action(caller_id, hub_id, "MEMBER_BAN", ban["userName"], %{
            "_targetId" => user_id,
            "reason" => reason,
            "deleteMessageDays" => clean_days,
            "deletedMessagesCount" => deleted_count
          })

          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_USER_BANNED", %{
            "hubId" => hub_id,
            "userId" => user_id
          })

          Purge.maybe_purge_empty_hub(hub_id)

          {:ok, 201, Map.put(ban, "deletedMessagesCount", deleted_count)}
      end
    end
  end

  def delete_ban(caller_id, hub_id, user_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "ban_members",
           require_2fa_check: true
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        Db.query(
          "DELETE FROM anticeil_community_bans WHERE hub_id = $1 AND (user_id = $2 OR id = $2)",
          [
            hub_id,
            user_id
          ]
        )

        State.update(:memory_bans, fn bans ->
          bans = if is_map(bans), do: bans, else: %{}
          list = Map.get(bans, hub_id, [])

          Map.put(
            bans,
            hub_id,
            Enum.reject(list, &(is_map(&1) and (&1["userId"] == user_id or &1["id"] == user_id)))
          )
        end)

        Support.persist_store("bans", State.get(:memory_bans))

        Audit.action(
          caller_id,
          hub_id,
          "MEMBER_UNBAN",
          Users.resolve_member_display_name(user_id),
          %{
            "_targetId" => user_id
          }
        )

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_USER_UNBANNED", %{
          "hubId" => hub_id,
          "userId" => user_id
        })

        {:ok, %{success: true, userId: user_id}}
    end
  end
end
