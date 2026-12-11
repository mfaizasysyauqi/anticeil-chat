defmodule AnticeilChatApi.Features.Community.Engine.ColonyJoin do
  alias AnticeilChatApi.Core.{Db, Kv, Time}

  alias AnticeilChatApi.Features.Community.Engine.{
    Bootstrap,
    Hubs,
    Invites,
    State,
    SystemMessages,
    Users
  }

  alias AnticeilChatApi.Features.Community.Moderation.Captcha
  alias AnticeilChatApi.Features.Community.Audit
  alias AnticeilChatApi.Realtime

  def join_colony(caller_id, body) do
    Bootstrap.ensure_tables()
    platform_id = State.resolve_platform_id(nil, body, %{}, %{})
    colony_id = body["colonyId"]
    invite_code = body["inviteCode"]
    join_user = if is_map(body["user"]), do: body["user"], else: %{}
    body_user_id = body["userId"]

    req_user_id =
      cond do
        caller_id not in [nil, "", "default-user"] -> caller_id
        body_user_id not in [nil, ""] -> body_user_id
        join_user["id"] not in [nil, ""] -> join_user["id"]
        true -> nil
      end

    if req_user_id in [nil, "", "default-user"] do
      {:error, 401,
       %{
         error: "Unauthorized",
         message: "Silakan login terlebih dahulu untuk bergabung ke colony."
       }}
    else
      raw_invite_code = if is_binary(invite_code), do: String.trim(invite_code), else: ""
      do_join(req_user_id, raw_invite_code, colony_id, join_user, platform_id)
    end
  end

  defp do_join(req_user_id, raw_invite_code, colony_id, join_user, platform_id) do
    {hub, matched_invite} =
      cond do
        raw_invite_code != "" ->
          case Invites.resolve_invite_target(raw_invite_code) do
            nil -> {nil, nil}
            resolved -> {resolved.hub, resolved.invite}
          end

        colony_id not in [nil, ""] ->
          case Db.query(
                 ~s|SELECT * FROM anticeil_community_hubs WHERE id = $1 AND id != 'anticeil' LIMIT 1|,
                 [
                   colony_id
                 ]
               ) do
            {:ok, [row | _]} -> {row, nil}
            _ -> {nil, nil}
          end

        true ->
          {nil, nil}
      end

    cond do
      hub == nil and raw_invite_code != "" ->
        {:error, 404,
         %{
           error: "INVITE_NOT_FOUND",
           message: "Kode undangan tidak valid, sudah kedaluwarsa, atau telah dicabut."
         }}

      hub == nil ->
        {:error, 404,
         %{error: "COLONY_NOT_FOUND", message: "Colony atau kode undangan tidak ditemukan."}}

      true ->
        join_to_hub(hub, matched_invite, req_user_id, raw_invite_code, join_user, platform_id)
    end
  end

  defp join_to_hub(hub, matched_invite, req_user_id, raw_invite_code, join_user, platform_id) do
    hub_id = hub["id"]
    equivalent_ids = Users.resolve_equivalent_user_ids(req_user_id)

    banned =
      match?(
        {:ok, [_ | _]},
        Db.query(
          "SELECT reason FROM anticeil_community_bans WHERE hub_id = $1 AND user_id = ANY($2::varchar[]) LIMIT 1",
          [
            hub_id,
            equivalent_ids
          ]
        )
      )

    if banned do
      {:error, 403,
       %{
         error: "USER_BANNED",
         message: "Anda diblokir dari colony ini dan tidak dapat bergabung."
       }}
    else
      existing_member =
        case Db.query(
               "SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = ANY($2::varchar[]) LIMIT 1",
               [
                 hub_id,
                 equivalent_ids
               ]
             ) do
          {:ok, [row | _]} -> row
          _ -> nil
        end

      is_owner =
        hub["owner_id"] != nil and
          to_string(hub["owner_id"]) in Enum.map(equivalent_ids, &to_string/1)

      already_member = is_owner or existing_member != nil

      case maybe_add_member(
             hub,
             matched_invite,
             req_user_id,
             raw_invite_code,
             join_user,
             already_member,
             is_owner,
             platform_id
           ) do
        {:error, status, payload} ->
          {:error, status, payload}

        :ok ->
          State.update(:memory_hub_members, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}
            members = Map.get(existing, hub_id, %{})

            role =
              cond do
                is_owner -> "owner"
                existing_member != nil -> existing_member["role"] || "member"
                true -> "member"
              end

            Map.put(existing, hub_id, Map.put(members, req_user_id, role))
          end)

          members_count =
            case Db.query(
                   "SELECT COUNT(DISTINCT user_id)::int as cnt FROM anticeil_community_members WHERE hub_id = $1",
                   [hub_id]
                 ) do
              {:ok, [row | _]} -> max(to_int(row["cnt"]), 1)
              _ -> 1
            end

          resolved_role =
            cond do
              is_owner -> "owner"
              existing_member != nil -> existing_member["role"] || "member"
              true -> "member"
            end

          {:ok,
           %{
             success: true,
             alreadyMember: already_member,
             colony: Hubs.format_hub_summary(hub, members_count, resolved_role)
           }}
      end
    end
  end

  defp maybe_add_member(_hub, _invite, _user, _code, _join_user, true, _owner, _platform), do: :ok

  defp maybe_add_member(
         hub,
         matched_invite,
         req_user_id,
         raw_invite_code,
         join_user,
         false,
         is_owner,
         platform_id
       ) do
    hub_id = hub["id"]
    is_private = hub["is_public"] == false or hub["visibility"] == "private"

    cond do
      raw_invite_code == "" and is_private ->
        {:error, 403,
         %{
           error: "INVITE_REQUIRED",
           message:
             "Colony ini bersifat privat dan memerlukan tautan atau kode undangan yang valid."
         }}

      true ->
        with :ok <- check_pause(hub_id, hub),
             :ok <- check_and_consume_invite(matched_invite),
             :ok <- check_raid(hub, req_user_id, join_user) do
          Db.query(
            "INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label, platform_id) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (hub_id, user_id) DO NOTHING",
            [
              "#{hub_id}_#{req_user_id}",
              hub_id,
              req_user_id,
              if(is_owner, do: "owner", else: "member"),
              if(is_owner, do: "Pemilik", else: "Anggota"),
              platform_id
            ]
          )

          Kv.set("colony_member_joined_#{hub_id}_#{req_user_id}", Time.now_iso())

          Audit.action(
            req_user_id,
            hub_id,
            "MEMBER_JOIN_INVITE",
            raw_invite_code || hub["name"],
            %{
              "_targetId" => req_user_id
            }
          )

          Realtime.emit_global("COMMUNITY_MEMBER_JOINED", %{
            "hubId" => hub_id,
            "userId" => req_user_id
          })

          actor_name = join_user["name"] || Users.resolve_member_display_name(req_user_id)

          SystemMessages.dispatch_colony_system_message(%{
            hub: Hubs.format_hub_summary(hub, 1, "member"),
            kind: "welcome",
            actorId: req_user_id,
            actorName: actor_name,
            actorAvatar: join_user["avatar"]
          })

          :ok
        end
    end
  end

  defp check_pause(hub_id, hub) do
    case State.get_colony_invite_pause_state(hub_id, hub) do
      %{paused: true, reason: reason} ->
        {:error, 403, %{error: "INVITES_PAUSED", message: reason}}

      _ ->
        :ok
    end
  end

  defp check_and_consume_invite(nil), do: :ok

  defp check_and_consume_invite(matched_invite) do
    expires_at = matched_invite["expires_at"]

    if expires_at != nil and Time.parse_ms(expires_at) > 0 and
         Time.parse_ms(expires_at) <= System.system_time(:millisecond) do
      {:error, 410, %{error: "INVITE_EXPIRED", message: "Tautan undangan ini sudah kedaluwarsa."}}
    else
      case Db.query(
             """
             UPDATE anticeil_community_invites
             SET uses = COALESCE(uses, 0) + 1
             WHERE id = $1
               AND (expires_at IS NULL OR expires_at > NOW())
               AND (COALESCE(max_uses, 0) = 0 OR COALESCE(uses, 0) < max_uses)
             RETURNING *
             """,
             [matched_invite["id"]]
           ) do
        {:ok, [row | _]} ->
          Realtime.emit_global("COMMUNITY_INVITE_USED", %{
            "hubId" => matched_invite["hub_id"],
            "inviteId" => matched_invite["id"],
            "uses" => to_int(row["uses"])
          })

          :ok

        _ ->
          latest_expired =
            case Db.query(
                   "SELECT expires_at FROM anticeil_community_invites WHERE id = $1 LIMIT 1",
                   [
                     matched_invite["id"]
                   ]
                 ) do
              {:ok, [row | _]} ->
                row["expires_at"] != nil and
                  Time.parse_ms(row["expires_at"]) <= System.system_time(:millisecond)

              _ ->
                false
            end

          if latest_expired do
            {:error, 410,
             %{error: "INVITE_EXPIRED", message: "Tautan undangan ini sudah kedaluwarsa."}}
          else
            {:error, 410,
             %{
               error: "INVITE_MAX_USES",
               message: "Batas pemakaian tautan undangan ini sudah habis."
             }}
          end
      end
    end
  end

  defp check_raid(hub, req_user_id, _join_user) do
    result =
      Captcha.evaluate_join_raid_and_challenge(
        hub["id"],
        hub["name"],
        hub["owner_id"],
        req_user_id,
        %{},
        %{}
      )

    if result.allowed do
      :ok
    else
      payload = %{error: result.error, message: result.message}

      payload =
        if result[:challenge], do: Map.put(payload, :challenge, result.challenge), else: payload

      {:error, result.status, payload}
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

