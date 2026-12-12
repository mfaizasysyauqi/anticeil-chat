defmodule Anticeil.Features.Community.Engine.InviteManagement do
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Community.Engine.{Bootstrap, Hubs, Invites, Users}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Moderation.{Members, Permissions}

  def resolve_invite(raw_code, caller_id \\ nil) do
    Bootstrap.ensure_tables()
    code = raw_code |> to_string() |> String.trim()

    if code == "" do
      {:error, 400,
       %{valid: false, errorCode: "INVALID_CODE", message: "Kode undangan wajib diisi."}}
    else
      case Invites.resolve_invite_target(code) do
        nil ->
          {:error, 404,
           %{
             valid: false,
             errorCode: "INVITE_NOT_FOUND",
             message: "Kode undangan tidak ditemukan, kedaluwarsa, atau sudah dicabut."
           }}

        %{hub: hub, invite: invite, kind: kind} ->
          pause_state = State.get_colony_invite_pause_state(hub["id"], hub)

          members_count =
            case Db.query(
                   "SELECT COUNT(DISTINCT user_id)::int as cnt FROM anticeil_community_members WHERE hub_id = $1",
                   [hub["id"]]
                 ) do
              {:ok, [row | _]} -> max(to_int(row["cnt"]), 1)
              _ -> 1
            end

          {already_member, is_banned} =
            if caller_id not in [nil, "", "default-user"] do
              is_member =
                match?(
                  {:ok, [_ | _]},
                  Db.query(
                    "SELECT 1 FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
                    [
                      hub["id"],
                      caller_id
                    ]
                  )
                )

              {hub["owner_id"] == caller_id or is_member,
               Members.is_user_banned_from_hub(hub["id"], caller_id).banned}
            else
              {false, false}
            end

          exp_iso = (invite && (invite["expires_at"] || invite["expiresAt"])) || nil

          is_expired =
            exp_iso != nil and Time.parse_ms(exp_iso) <= System.system_time(:millisecond)

          max_uses = to_int(invite && (invite["max_uses"] || invite["maxUses"]))
          uses_val = to_int(invite && invite["uses"])
          is_maxed = invite != nil and max_uses > 0 and uses_val >= max_uses

          {error_code, message} =
            cond do
              is_banned -> {"USER_BANNED", "Anda diblokir dari colony ini."}
              not already_member and pause_state.paused -> {"INVITES_PAUSED", pause_state.reason}
              is_expired -> {"INVITE_EXPIRED", "Tautan undangan ini sudah kedaluwarsa."}
              is_maxed -> {"INVITE_MAX_USES", "Batas pemakaian tautan undangan ini sudah habis."}
              true -> {nil, nil}
            end

          {:ok,
           %{
             valid: error_code == nil,
             code:
               (invite && invite["code"]) ||
                 if(kind == "vanity", do: hub["custom_invite_vanity"], else: hub["invite_code"]) ||
                 code,
             kind: kind,
             colony:
               Hubs.format_hub_summary(
                 hub,
                 members_count,
                 if(already_member, do: "member", else: "guest")
               ),
             inviterName:
               (invite && (invite["inviter_name"] || invite["inviterName"])) ||
                 "#{hub["name"]} (Colony Link)",
             uses: uses_val,
             maxUses: max_uses,
             expiresAt: exp_iso,
             isPaused: pause_state.paused,
             alreadyMember: already_member,
             isBanned: is_banned,
             errorCode: error_code,
             message: message
           }}
      end
    end
  end

  def get_invites(caller_id, hub_id) do
    Bootstrap.ensure_tables()

    if hub_id in [nil, "", "anticeil"] do
      {:ok, []}
    else
      case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
        {:error, error} ->
          {:error, error.status, %{error: error.error, message: error.message}}

        {:ok, _} ->
          case Db.query(
                 "SELECT * FROM anticeil_community_invites WHERE hub_id = $1 ORDER BY created_at DESC",
                 [
                   hub_id
                 ]
               ) do
            {:ok, rows} ->
              {:ok,
               Enum.map(rows, fn r ->
                 %{
                   id: r["id"],
                   hubId: r["hub_id"],
                   colonyId: r["hub_id"],
                   code: r["code"],
                   inviterId: r["inviter_id"] || nil,
                   inviterName: r["inviter_name"] || "Anggota",
                   channelId: r["channel_id"] || nil,
                   uses: to_int(r["uses"]),
                   maxUses: to_int(r["max_uses"]),
                   expiresAt: Time.to_js_iso(r["expires_at"]),
                   createdAt: Time.to_js_iso(r["created_at"])
                 }
               end)}

            _ ->
              {:error, 500, %{error: "Gagal memuat daftar undangan"}}
          end
      end
    end
  end

  def create_invite(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()

    cond do
      caller_id in [nil, "", "default-user"] ->
        {:error, 401,
         %{error: "Unauthorized", message: "Login diperlukan untuk membuat tautan undangan."}}

      hub_id in [nil, "", "anticeil"] ->
        {:error, 400,
         %{
           error: "INVALID_COLONY",
           message: "Tidak dapat membuat kode undangan untuk ruang pesan langsung."
         }}

      true ->
        hub =
          case Db.query(
                 "SELECT id, owner_id FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
                 [hub_id]
               ) do
            {:ok, [row | _]} -> row
            _ -> nil
          end

        cond do
          is_nil(hub) ->
            {:error, 404, %{error: "COLONY_NOT_FOUND", message: "Colony tidak ditemukan."}}

          hub["owner_id"] != caller_id and
              not match?(
                {:ok, [_ | _]},
                Db.query(
                  "SELECT 1 FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
                  [
                    hub_id,
                    caller_id
                  ]
                )
              ) ->
            {:error, 403,
             %{
               error: "FORBIDDEN",
               message: "Hanya anggota colony yang dapat membuat tautan undangan."
             }}

          true ->
            code = State.generate_unique_invite_code()
            id = "inv_#{System.system_time(:millisecond)}_#{random_hex(3)}"
            inviter_name = Users.get_profile(caller_id)["name"] || "Anggota"
            max_uses = max(0, to_int(body["maxUses"]))
            expires_at = body["expiresAt"]
            channel_id = body["channelId"] || nil

            invite = %{
              "id" => id,
              "hubId" => hub_id,
              "colonyId" => hub_id,
              "code" => code,
              "inviterId" => caller_id,
              "inviterName" => inviter_name,
              "channelId" => channel_id,
              "uses" => 0,
              "maxUses" => max_uses,
              "expiresAt" => expires_at,
              "createdAt" => Time.now_iso()
            }

            case Db.query(
                   """
                   INSERT INTO anticeil_community_invites
                       (id, hub_id, code, inviter_id, inviter_name, channel_id, max_uses, uses, expires_at, created_at)
                   VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                   """,
                   [
                     id,
                     hub_id,
                     code,
                     caller_id,
                     inviter_name,
                     channel_id,
                     max_uses,
                     0,
                     to_db_time(expires_at),
                     to_db_time(invite["createdAt"])
                   ]
                 ) do
              {:ok, _} ->
                State.update(:memory_invites, fn invites ->
                  invites = if is_map(invites), do: invites, else: %{}
                  Map.update(invites, hub_id, [invite], &[invite | &1])
                end)

                Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
                  "invites",
                  State.get(:memory_invites)
                )

                audit_action(caller_id, hub_id, "INVITE_CREATE", code, %{
                  "_targetId" => id,
                  "maxUses" => max_uses,
                  "expiresAt" => expires_at
                })

                Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_INVITE_CREATED", invite)
                {:ok, 201, invite}

              _ ->
                {:error, 500,
                 %{
                   error: "INVITE_CREATE_FAILED",
                   message: "Gagal menyimpan tautan undangan ke database."
                 }}
            end
        end
    end
  end

  def delete_invite(caller_id, hub_id, invite_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        case Db.query(
               "DELETE FROM anticeil_community_invites WHERE hub_id = $1 AND (id = $2 OR LOWER(code) = LOWER($2)) RETURNING id, code",
               [hub_id, invite_id]
             ) do
          {:ok, [deleted | _]} ->
            deleted_code = deleted["code"] || invite_id

            State.update(:memory_invites, fn invites ->
              invites = if is_map(invites), do: invites, else: %{}

              Map.update(invites, hub_id, [], fn list ->
                Enum.reject(list, fn i ->
                  is_map(i) and
                    (i["id"] == invite_id or
                       String.downcase(to_string(i["code"] || "")) == String.downcase(invite_id))
                end)
              end)
            end)

            Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
              "invites",
              State.get(:memory_invites)
            )

            audit_action(caller_id, hub_id, "INVITE_REVOKE", deleted_code, %{
              "_targetId" => invite_id
            })

            Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_INVITE_DELETED", %{
              "hubId" => hub_id,
              "inviteId" => invite_id
            })

            {:ok, %{success: true, id: invite_id, code: deleted_code}}

          _ ->
            {:error, 404,
             %{error: "INVITE_NOT_FOUND", message: "Tautan undangan tidak ditemukan."}}
        end
    end
  end

  def regenerate_primary_invite(caller_id, hub_id) do
    Bootstrap.ensure_tables()

    cond do
      caller_id in [nil, "", "default-user"] ->
        {:error, 401, %{error: "Unauthorized", message: "Login diperlukan."}}

      hub_id in [nil, "", "anticeil"] ->
        {:error, 400,
         %{error: "INVALID_COLONY", message: "Colony utama tidak mendukung reset kode undangan."}}

      true ->
        hub =
          case Db.query(
                 "SELECT id, owner_id FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
                 [hub_id]
               ) do
            {:ok, [row | _]} -> row
            _ -> nil
          end

        if is_nil(hub) do
          {:error, 404, %{error: "COLONY_NOT_FOUND", message: "Colony tidak ditemukan."}}
        else
          is_owner = hub["owner_id"] == caller_id

          role =
            case Db.query(
                   "SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
                   [
                     hub_id,
                     caller_id
                   ]
                 ) do
              {:ok, [row | _]} -> row["role"]
              _ -> nil
            end

          if not is_owner and hub["owner_id"] != nil and role not in ["owner", "admin"] do
            {:error, 403,
             %{
               error: "FORBIDDEN",
               message:
                 "Hanya Pemilik atau Admin colony yang dapat mengatur ulang kode undangan utama."
             }}
          else
            new_code = State.generate_unique_invite_code()

            Db.query(
              "UPDATE anticeil_community_hubs SET invite_code = $1, updated_at = NOW() WHERE id = $2",
              [
                new_code,
                hub_id
              ]
            )

            State.update(:memory_hubs, fn hubs ->
              Enum.map(hubs || [], fn h ->
                if is_map(h) and h["id"] == hub_id,
                  do: Map.put(h, "inviteCode", new_code),
                  else: h
              end)
            end)

            audit_action(caller_id, hub_id, "INVITE_PRIMARY_REGENERATED", new_code, %{
              "_targetId" => hub_id
            })

            Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_HUB_UPDATED", %{
              "id" => hub_id,
              "inviteCode" => new_code
            })

            {:ok, %{success: true, inviteCode: new_code}}
          end
        end
    end
  end

  defp audit_action(caller_id, hub_id, action, target_name, details) do
    Anticeil.Features.Community.Audit.action(
      caller_id,
      hub_id,
      action,
      target_name,
      details
    )
  end

  defp random_hex(bytes), do: :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)

  defp to_db_time(nil), do: nil
  defp to_db_time(%DateTime{} = value), do: value

  defp to_db_time(value) do
    case DateTime.from_iso8601(to_string(value)) do
      {:ok, dt, _} -> dt
      _ -> nil
    end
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
