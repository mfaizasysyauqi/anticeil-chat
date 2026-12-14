defmodule Anticeil.Features.Community.Engine.BlocksInvites do
  alias Anticeil.Core.{Db, Time}

  alias Anticeil.Features.Community.Engine.{Bootstrap, Hubs, KvParity, SystemMessages, Users}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Users.Permissions.FriendsKv

  alias Anticeil.Features.Community.Moderation.{Captcha, Members, Permissions}
  alias Anticeil.Features.Family.Utils, as: FamilyUtils

  def get_blocked_users(caller_id) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, "", "default-user"] do
      {:ok, []}
    else
      case Db.query(
             "SELECT blocked_user_id, created_at FROM anticeil_blocked_users WHERE user_id = $1 ORDER BY created_at DESC",
             [caller_id]
           ) do
        {:ok, rows} ->
          results =
            Enum.map(rows, fn r ->
              u = Users.get_profile(r["blocked_user_id"])

              %{
                "id" => r["blocked_user_id"],
                "name" => u["name"] || "Pengguna Anticeil",
                "username" => u["username"],
                "avatar" => u["avatar"],
                "blockedAt" => Time.to_js_iso(r["created_at"])
              }
            end)

          {:ok, results}

        _ ->
          blocked_ids = KvParity.get_blocked_users_kv(caller_id)

          {:ok,
           Enum.map(blocked_ids, fn bid ->
             u = KvParity.build_offline_user_record(bid)

             %{
               "id" => bid,
               "name" => u["name"],
               "username" => u["username"],
               "avatar" => u["avatar"],
               "blockedAt" => Time.now_iso()
             }
           end)}
      end
    end
  end

  def block_user(caller_id, target_user_id) do
    Bootstrap.ensure_tables()

    cond do
      target_user_id in [nil, ""] ->
        {:error, 400, %{message: "targetUserId wajib diisi"}}

      caller_id in [nil, "", "default-user"] ->
        {:error, 401, %{message: "Unauthorized"}}

      target_user_id == caller_id ->
        {:error, 400, %{message: "Tidak bisa memblokir diri sendiri"}}

      true ->
        Db.query(
          "INSERT INTO anticeil_blocked_users (id, user_id, blocked_user_id) VALUES ($1, $2, $3) ON CONFLICT (user_id, blocked_user_id) DO NOTHING",
          [
            "blk_#{System.system_time(:millisecond)}_#{random_suffix()}",
            caller_id,
            target_user_id
          ]
        )

        Db.query(
          "DELETE FROM anticeil_friends WHERE (user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1)",
          [caller_id, target_user_id]
        )

        FriendsKv.kv_unmark_dm_accepted(
          FriendsKv.dm_channel_ids_for_pair([caller_id], [target_user_id])
        )

        Db.query(
          "DELETE FROM anticeil_friend_requests WHERE (sender_id = $1 AND receiver_id = $2) OR (sender_id = $2 AND receiver_id = $1)",
          [caller_id, target_user_id]
        )

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_USER_BLOCKED", %{
          "userId" => caller_id,
          "targetUserId" => target_user_id
        })

        {:ok, %{success: true, targetUserId: target_user_id}}
    end
  end

  def unblock_user(caller_id, target_user_id) do
    Bootstrap.ensure_tables()

    if caller_id not in [nil, "", "default-user"] and target_user_id not in [nil, ""] do
      Db.query("DELETE FROM anticeil_blocked_users WHERE user_id = $1 AND blocked_user_id = $2", [
        caller_id,
        target_user_id
      ])

      KvParity.set_blocked_user_kv(caller_id, target_user_id, false)

      Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_USER_UNBLOCKED", %{
        "userId" => caller_id,
        "targetUserId" => target_user_id
      })
    end

    {:ok, %{success: true, targetUserId: target_user_id}}
  end

  def get_server_invitations(caller_id) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      my_ids = Users.resolve_equivalent_user_ids(caller_id)

      case Db.query(
             """
             SELECT
                 si.id,
                 si.hub_id as "serverId",
                 h.name as "serverName",
                 h.description as "serverDescription",
                 h.icon_url as "serverIconUrl",
                 COALESCE(NULLIF(TRIM(CONCAT(ui."firstName", ' ', ui."lastName")), ''), ui.email, 'Admin') as "inviterName",
                 ui.email as "inviterEmail",
                 ui."imageUrl" as "inviterAvatar",
                 si.created_at as "createdAt",
                 (SELECT COUNT(*) FROM anticeil_community_members cm WHERE cm.hub_id = si.hub_id) as "membersCount"
             FROM anticeil_server_invitations si
             JOIN anticeil_community_hubs h ON si.hub_id = h.id
             LEFT JOIN "user" u ON si.inviter_id = u.id
             LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
             WHERE si.invitee_id = ANY($1::varchar[]) AND si.status = 'pending'
             ORDER BY si.created_at DESC
             """,
             [my_ids]
           ) do
        {:ok, rows} ->
          {:ok,
           Enum.map(rows, fn r ->
             %{
               "id" => r["id"],
               "serverId" => r["serverId"],
               "serverName" => r["serverName"],
               "serverDescription" =>
                 r["serverDescription"] ||
                   "Komunitas Anticeil untuk kolaborasi dan obrolan santai.",
               "serverIconUrl" => r["serverIconUrl"] || nil,
               "inviterName" => r["inviterName"],
               "inviterUsername" =>
                 if(r["inviterEmail"],
                   do:
                     r["inviterEmail"]
                     |> String.split("@")
                     |> List.first()
                     |> String.downcase()
                     |> String.replace(~r/[^a-z0-9_]/, ""),
                   else: nil
                 ),
               "inviterAvatar" => r["inviterAvatar"] || nil,
               "createdAt" => FamilyUtils.format_date_id(r["createdAt"]),
               "membersCount" => max(to_int(r["membersCount"]), 1)
             }
           end)}

        _ ->
          kv_invitations =
            my_ids
            |> Enum.flat_map(&KvParity.list_server_invites_kv/1)
            |> Enum.filter(&(is_map(&1) and &1["status"] == "pending"))
            |> Enum.uniq_by(& &1["id"])

          {:ok, kv_invitations}
      end
    end
  end

  def invite_user_to_hub(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()
    target_user_id = body["targetUserId"]
    target_username = body["targetUsername"]

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, %{callerId: inviter_id}} ->
        if target_user_id in [nil, ""] and target_username in [nil, ""] do
          {:error, 400, %{success: false, message: "Target user ID atau username wajib diisi"}}
        else
          do_invite(inviter_id, hub_id, target_user_id, target_username)
        end
    end
  end

  defp do_invite(inviter_id, hub_id, target_user_id, target_username) do
    target =
      cond do
        target_user_id not in [nil, ""] ->
          if Users.user_exists?(target_user_id), do: Users.get_profile(target_user_id), else: nil

        target_username not in [nil, ""] ->
          Anticeil.Features.Community.Engine.Social.find_db_user(target_username)

        true ->
          nil
      end

    if target == nil do
      {:error, 404,
       %{success: false, code: "USER_NOT_FOUND", message: "Pengguna tidak ditemukan di database"}}
    else
      already_member =
        match?(
          {:ok, [_ | _]},
          Db.query(
            "SELECT 1 FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
            [
              hub_id,
              target["id"]
            ]
          )
        )

      already_invited =
        match?(
          {:ok, [_ | _]},
          Db.query(
            "SELECT 1 FROM anticeil_server_invitations WHERE hub_id = $1 AND invitee_id = $2 AND status = $3",
            [hub_id, target["id"], "pending"]
          )
        )

      cond do
        already_member ->
          {:ok,
           %{
             success: false,
             alreadyMember: true,
             message:
               "Pengguna @#{target["username"] || target["name"]} sudah menjadi anggota server ini"
           }}

        already_invited ->
          {:ok,
           %{
             success: false,
             alreadyInvited: true,
             message: "Undangan sudah pernah dikirim ke @#{target["username"] || target["name"]}"
           }}

        true ->
          inv_id = "sinv_#{System.system_time(:millisecond)}_#{random_suffix()}"

          Db.query(
            "INSERT INTO anticeil_server_invitations (id, hub_id, inviter_id, invitee_id, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (hub_id, invitee_id) DO UPDATE SET status = $5, created_at = NOW()",
            [inv_id, hub_id, inviter_id, target["id"], "pending"]
          )

          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_SERVER_INVITATION_RECEIVED", %{
            "hubId" => hub_id,
            "inviteeId" => target["id"]
          })

          {:ok,
           %{
             success: true,
             message: "Undangan ke server berhasil dikirim ke #{target["name"]}!",
             user: target
           }}
      end
    end
  end

  def accept_server_invitation(caller_id, invitation_id) do
    Bootstrap.ensure_tables()

    case Db.query("SELECT * FROM anticeil_server_invitations WHERE id = $1 AND invitee_id = $2", [
           invitation_id,
           caller_id
         ]) do
      {:ok, [inv | _]} ->
        hub_id = inv["hub_id"]

        cond do
          Members.is_user_banned_from_hub(hub_id, caller_id).banned ->
            {:error, 403,
             %{
               success: false,
               error: "USER_BANNED",
               message: "Anda diblokir dari colony ini dan tidak dapat bergabung."
             }}

          State.get_colony_invite_pause_state(hub_id).paused ->
            {:error, 403,
             %{
               success: false,
               error: "INVITES_PAUSED",
               message: State.get_colony_invite_pause_state(hub_id).reason
             }}

          true ->
            raid =
              Captcha.evaluate_join_raid_and_challenge(hub_id, hub_id, nil, caller_id, %{}, %{})

            if not raid.allowed do
              payload = %{success: false, error: raid.error, message: raid.message}

              payload =
                if raid[:challenge],
                  do: Map.put(payload, :challenge, raid.challenge),
                  else: payload

              {:error, raid.status, payload}
            else
              Db.query(
                "INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (hub_id, user_id) DO NOTHING",
                ["mem_#{hub_id}_#{caller_id}", hub_id, caller_id, "member", "Anggota"]
              )

              Anticeil.Core.Kv.set(
                "colony_member_joined_#{hub_id}_#{caller_id}",
                Time.now_iso()
              )

              Db.query("DELETE FROM anticeil_server_invitations WHERE id = $1", [invitation_id])

              hub =
                case Db.query("SELECT * FROM anticeil_community_hubs WHERE id = $1", [hub_id]) do
                  {:ok, [r | _]} ->
                    %{
                      "id" => r["id"],
                      "name" => r["name"],
                      "iconType" => r["icon_type"] || "code",
                      "initials" =>
                        r["initials"] ||
                          (r["name"] || "SV") |> String.slice(0, 2) |> String.upcase(),
                      "description" => r["description"] || "",
                      "inviteCode" => r["invite_code"],
                      "customInviteVanity" => r["custom_invite_vanity"] || nil,
                      "color" => r["color"] || "bg-indigo-600",
                      "iconUrl" => r["icon_url"] || nil,
                      "role" => "member"
                    }

                  _ ->
                    nil
                end

              Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MEMBER_JOINED", %{
                "hubId" => hub_id,
                "userId" => caller_id
              })

              actor_name = Users.resolve_member_display_name(caller_id)

              SystemMessages.dispatch_colony_system_message(%{
                hub:
                  Hubs.format_hub_summary(hub || %{"id" => hub_id, "name" => hub_id}, 1, "member"),
                kind: "welcome",
                actorId: caller_id,
                actorName: actor_name,
                actorAvatar: nil
              })

              {:ok, %{success: true, hub: hub}}
            end
        end

      _ ->
        {:error, 404, %{success: false, message: "Undangan tidak ditemukan"}}
    end
  end

  def reject_server_invitation(caller_id, invitation_id) do
    Bootstrap.ensure_tables()

    Db.query("DELETE FROM anticeil_server_invitations WHERE id = $1 AND invitee_id = $2", [
      invitation_id,
      caller_id
    ])

    {:ok, %{success: true, id: invitation_id}}
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 5)
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_int(_), do: 0
end
