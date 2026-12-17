defmodule Anticeil.Features.Community.Moderation.Messages do
  alias Anticeil.Core.{Db, Kv}
  alias Anticeil.Features.Community.Moderation.{Members, Safety}

  def verify_channel_access(caller_id, channel_id, opts \\ []) do
    clean_caller = caller_id |> to_string() |> String.trim()
    ttl = Application.get_env(:anticeil_chat_api, :access_cache_ttl_ms, 2_000)

    if opts == [] and ttl > 0 and clean_caller not in ["", "default-user", "me"] do
      Anticeil.Core.TtlCache.fetch(
        {:channel_access, clean_caller, to_string(channel_id)},
        ttl,
        fn -> do_verify_channel_access(caller_id, channel_id, opts) end
      )
    else
      do_verify_channel_access(caller_id, channel_id, opts)
    end
  end

  defp do_verify_channel_access(caller_id, channel_id, opts) do
    clean_caller = caller_id |> to_string() |> String.trim()
    clean_channel_id = channel_id |> to_string() |> String.trim()

    cond do
      clean_caller == "" or clean_caller in ["default-user", "me"] ->
        %{
          ok: false,
          status: 401,
          error: "AUTHENTICATION_REQUIRED",
          message: "Silakan login terlebih dahulu."
        }

      clean_channel_id == "" ->
        %{ok: false, status: 400, error: "INVALID_CHANNEL", message: "Channel ID wajib diisi."}

      true ->
        channel =
          case Db.query("SELECT * FROM anticeil_community_channels WHERE id = $1 LIMIT 1", [
                 clean_channel_id
               ]) do
            {:ok, [row | _]} -> row
            _ -> nil
          end

        channel =
          channel ||
            Kv.get("colony_channels_kv", [])
            |> List.wrap()
            |> Enum.find(&(to_string(&1["id"] || "") == clean_channel_id))

        is_dm_id =
          Enum.any?(["dm-", "dm_", "gdm-", "gdm_"], &String.starts_with?(clean_channel_id, &1))

        is_dm =
          is_dm_id or
            truthy_field(channel, "is_direct_message", "isDirectMessage") or
            String.upcase(to_string(channel_field(channel, "category") || "")) ==
              "DIRECT MESSAGES"

        cond do
          is_dm ->
            verify_dm_access(channel, clean_channel_id, clean_caller)

          channel == nil ->
            %{
              ok: false,
              status: 404,
              error: "CHANNEL_NOT_FOUND",
              message: "Saluran tidak ditemukan."
            }

          true ->
            verify_colony_access(channel, clean_caller, clean_channel_id, opts)
        end
    end
  end

  defp verify_dm_access(channel, clean_channel_id, clean_caller) do
    participants = channel_field(channel, "participants") || channel_field(channel, "memberIds")

    cond do
      is_list(participants) and participants != [] ->
        if clean_caller in Enum.map(participants, &to_string/1) do
          %{ok: true, hubId: nil, isDirectMessage: true, channel: channel}
        else
          %{
            ok: false,
            status: 403,
            error: "DM_ACCESS_DENIED",
            message: "Anda bukan partisipan dalam percakapan langsung ini."
          }
        end

      true ->
        matches_dm =
          clean_channel_id in ["dm-#{clean_caller}", "dm_#{clean_caller}"] or
            String.starts_with?(clean_channel_id, "dm-#{clean_caller}-") or
            String.ends_with?(clean_channel_id, "-#{clean_caller}") or
            String.starts_with?(clean_channel_id, "dm_#{clean_caller}_") or
            String.ends_with?(clean_channel_id, "_#{clean_caller}")

        if matches_dm do
          %{ok: true, hubId: nil, isDirectMessage: true, channel: channel}
        else
          %{
            ok: false,
            status: 403,
            error: "DM_ACCESS_DENIED",
            message: "Anda bukan partisipan dalam percakapan langsung ini."
          }
        end
    end
  end

  defp verify_colony_access(channel, clean_caller, clean_channel_id, opts) do
    hub_id =
      String.trim(
        to_string(
          channel_field(channel, "hub_id") || channel_field(channel, "hubId") ||
            channel_field(channel, "colonyId") || ""
        )
      )

    cond do
      hub_id == "" ->
        %{
          ok: false,
          status: 403,
          error: "CHANNEL_ACCESS_DENIED",
          message: "Akses ke saluran ini ditolak."
        }

      Members.is_user_banned_from_hub(hub_id, clean_caller).banned ->
        %{
          ok: false,
          status: 403,
          error: "USER_BANNED",
          message: "Anda diblokir dari Colony ini."
        }

      true ->
        %{hubRow: hub_row} = Safety.load_colony_safety_context(hub_id, clean_channel_id)
        owner_id = hub_row && (hub_row["owner_id"] || hub_row["ownerId"])
        is_owner = owner_id != nil and to_string(owner_id) == clean_caller
        is_private = truthy_field(channel, "is_private", "isPrivate")

        member_role =
          cond do
            is_owner ->
              "owner"

            true ->
              case Db.query(
                     "SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
                     [
                       hub_id,
                       clean_caller
                     ]
                   ) do
                {:ok, [row | _]} ->
                  if row["role"] do
                    to_string(row["role"])
                  else
                    kv_member_role(hub_id, clean_caller)
                  end

                _ ->
                  kv_member_role(hub_id, clean_caller)
              end
          end

        allow_public =
          Keyword.get(opts, :allow_public_anticeil, true) != false and hub_id == "anticeil" and
            not is_private

        cond do
          member_role == nil and not allow_public ->
            %{
              ok: false,
              status: 403,
              error: "NOT_A_MEMBER",
              message: "Anda bukan anggota Colony ini."
            }

          is_private and not is_owner and String.downcase(to_string(member_role)) != "admin" ->
            verify_private_overwrites(channel, hub_id, clean_caller, member_role)

          true ->
            %{ok: true, hubId: hub_id, isDirectMessage: false, channel: channel}
        end
    end
  end

  defp verify_private_overwrites(channel, hub_id, clean_caller, member_role) do
    raw_overwrites =
      channel_field(channel, "permission_overwrites") ||
        channel_field(channel, "permissionOverwrites")

    overwrites =
      cond do
        is_list(raw_overwrites) ->
          raw_overwrites

        is_binary(raw_overwrites) and String.trim(raw_overwrites) != "" ->
          case Jason.decode(raw_overwrites) do
            {:ok, parsed} when is_list(parsed) -> parsed
            _ -> []
          end

        true ->
          []
      end

    role_name = String.downcase(to_string(member_role))

    matching_role_ids =
      case Db.query("SELECT id, name FROM anticeil_community_roles WHERE hub_id = $1", [hub_id]) do
        {:ok, rows} ->
          rows
          |> Enum.filter(fn r ->
            String.downcase(to_string(r["name"] || "")) == role_name or
              String.downcase(to_string(r["id"] || "")) == role_name
          end)
          |> Enum.map(&to_string(&1["id"]))

        _ ->
          []
      end

    candidate_targets =
      [clean_caller, role_name | matching_role_ids]
      |> Enum.reject(&(&1 in [nil, ""]))
      |> MapSet.new()

    {allowed, denied} =
      Enum.reduce(overwrites, {false, false}, fn ov, {allowed, denied} ->
        ov_id = to_string(ov["id"] || ov["targetId"] || "") |> String.trim()

        if ov_id == "" or not MapSet.member?(candidate_targets, ov_id) do
          {allowed, denied}
        else
          deny_list =
            if is_list(ov["deny"]),
              do: Enum.map(ov["deny"], &(to_string(&1) |> String.upcase())),
              else: []

          allow_list =
            if is_list(ov["allow"]),
              do: Enum.map(ov["allow"], &(to_string(&1) |> String.upcase())),
              else: []

          denied = denied or "VIEW_CHANNEL" in deny_list
          allowed = allowed or "VIEW_CHANNEL" in allow_list or ov["allowed"] == true
          {allowed, denied}
        end
      end)

    if denied or not allowed do
      %{
        ok: false,
        status: 403,
        error: "PRIVATE_CHANNEL_ACCESS_DENIED",
        message: "Anda tidak memiliki izin mengakses saluran privat ini."
      }
    else
      %{ok: true, hubId: hub_id, isDirectMessage: false, channel: channel}
    end
  end

  defp kv_member_role(hub_id, user_id) do
    case Kv.get("colony_members_kv", %{}) do
      %{} = members -> get_in(members, [hub_id, user_id])
      _ -> nil
    end
  end

  defp channel_field(nil, _key), do: nil

  defp channel_field(channel, key) when is_map(channel) do
    channel[key] || channel[String.to_existing_atom(key)]
  rescue
    ArgumentError -> channel[key]
  end

  defp truthy_field(channel, key_a, key_b) do
    value = channel_field(channel, key_a)
    value = if is_nil(value), do: channel_field(channel, key_b), else: value
    value in [true, 1, "1", "true", "t"]
  end
end
