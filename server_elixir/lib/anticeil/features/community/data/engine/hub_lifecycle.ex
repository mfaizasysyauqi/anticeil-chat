defmodule Anticeil.Features.Community.Engine.HubLifecycle do
  alias Anticeil.Core.{Db, Kv, Time}
  alias Anticeil.Features.Community.{Audit, Boost.Schedule}
  alias Anticeil.Features.Community.Boost.Ledger
  alias Anticeil.Features.Community.Engine.{Bootstrap, Purge, SystemMessages, Users}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Moderation.Permissions
  alias Anticeil.Features.Media.Retention.Attachments

  @reset_deletes [
    "DELETE FROM anticeil_ant_apps WHERE hub_id != 'anticeil'",
    "DELETE FROM anticeil_assignments WHERE hub_id != 'anticeil'",
    "DELETE FROM anticeil_calendar_events WHERE hub_id != 'anticeil'",
    "DELETE FROM anticeil_community_messages WHERE channel_id IN (SELECT id FROM anticeil_community_channels WHERE hub_id != 'anticeil')",
    "DELETE FROM anticeil_community_channels WHERE hub_id != 'anticeil'",
    "DELETE FROM anticeil_community_members WHERE hub_id != 'anticeil'",
    "DELETE FROM anticeil_community_roles WHERE hub_id != 'anticeil'",
    "DELETE FROM anticeil_community_invites WHERE hub_id != 'anticeil'",
    "DELETE FROM anticeil_community_bans WHERE hub_id != 'anticeil'",
    "DELETE FROM anticeil_community_audit_log WHERE hub_id != 'anticeil'",
    "DELETE FROM anticeil_community_hubs WHERE id != 'anticeil'"
  ]

  def reset_all_colonies(caller_id) do
    if not Anticeil.Core.Users.is_official_platform_admin?(caller_id) do
      {:error, 403, %{error: "FORBIDDEN", message: "Hanya administrator resmi Anticeil."}}
    else
      if System.get_env("ALLOW_ADMIN_RESET") != "true" do
        {:error, 403,
         %{error: "RESET_DISABLED", message: "Reset massal dinonaktifkan demi keamanan produksi."}}
      else
        Bootstrap.ensure_tables()

        db_rows_removed =
          Enum.reduce(@reset_deletes, 0, fn sql, acc ->
            case Db.query(sql) do
              {:ok, _} -> acc
              _ -> acc
            end
          end)

        before_mem = length(State.get(:memory_hubs) || [])

        State.update(:memory_hubs, fn hubs ->
          Enum.filter(hubs || [], &(is_map(&1) and &1["id"] == "anticeil"))
        end)

        State.update(:memory_channels, fn channels ->
          Enum.filter(channels || [], &(is_map(&1) and &1["hubId"] == "anticeil"))
        end)

        Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
          "hubs",
          State.get(:memory_hubs)
        )

        Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
          "channels",
          State.get(:memory_channels)
        )

        {:ok,
         %{
           success: true,
           memoryKeysRemoved: before_mem - length(State.get(:memory_hubs) || []),
           dbRowsRemoved: db_rows_removed
         }}
      end
    end
  end

  def leave_hub(caller_id, hub_id) do
    Bootstrap.ensure_tables()

    cond do
      caller_id in [nil, ""] ->
        {:error, 401, %{error: "UNAUTHORIZED"}}

      hub_id == "anticeil" ->
        {:error, 400, %{message: "Anda tidak dapat meninggalkan server resmi Anticeil."}}

      true ->
        owner_id =
          case Db.query("SELECT owner_id FROM anticeil_community_hubs WHERE id = $1 LIMIT 1", [
                 hub_id
               ]) do
            {:ok, [row | _]} -> row["owner_id"]
            _ -> nil
          end

        cond do
          owner_id == caller_id ->
            {:error, 400,
             %{
               message:
                 "Pemilik tidak dapat meninggalkan Colony. Silakan hapus Colony atau alihkan kepemilikan terlebih dahulu."
             }}

          true ->
            Db.query(
              "DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
              [
                hub_id,
                caller_id
              ]
            )

            State.update(:memory_hub_members, fn members ->
              members = if is_map(members), do: members, else: %{}
              hub_members = Map.get(members, hub_id, %{})
              Map.put(members, hub_id, Map.delete(hub_members, caller_id))
            end)

            Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
              "members",
              State.get(:memory_hub_members)
            )

            Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MEMBER_REMOVED", %{
              "hubId" => hub_id,
              "userId" => caller_id
            })

            Purge.maybe_purge_empty_hub(hub_id)

            {:ok, %{success: true, message: "Berhasil keluar dari Colony.", hubId: hub_id}}
        end
    end
  end

  def boost_hub(caller_id, hub_id) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      start_boost(hub_id, caller_id, DateTime.utc_now())
    end
  end

  defp start_boost(hub_id, caller_id, now) do
    sub =
      case Db.query(
             "SELECT plan_id, status, boost_slots FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1",
             [
               caller_id
             ]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    remaining_slots = to_int(sub && sub["boost_slots"])
    is_admin = Anticeil.Core.Users.is_official_platform_admin?(caller_id)
    expires_at = Schedule.add_calendar_months_utc(now, 1)

    if remaining_slots <= 0 and not is_admin do
      {:error, 403,
       %{
         success: false,
         error: "NO_BOOST_SLOTS",
         message:
           "Anda tidak memiliki slot Colony Boost. Beli Slot Boost atau berlangganan Nectar/Royal terlebih dahulu!"
       }}
    else
      remaining_slots = if remaining_slots <= 0, do: 99, else: remaining_slots

      Ledger.sync_expired_colony_boosts(
        hub_id: hub_id,
        now: now,
        on_tier_changed: fn colony_id, _previous, _next ->
          Attachments.sync_media_pause_states(%{colonyId: colony_id})
        end
      )

      case Db.query("SELECT boosts_count FROM anticeil_community_hubs WHERE id = $1", [hub_id]) do
        {:ok, [_ | _]} ->
          grant =
            Ledger.record_boost_grant(%{
              hubId: hub_id,
              userId: caller_id,
              count: 1,
              startedAt: now,
              expiresAt: expires_at,
              source: if(is_admin, do: "manual", else: "subscription")
            })

          if not is_admin do
            Db.query(
              "UPDATE anticeil_user_subscriptions SET boost_slots = GREATEST(0, boost_slots - 1), updated_at = NOW() WHERE user_id = $1",
              [caller_id]
            )
          end

          remaining_slots = if is_admin, do: remaining_slots, else: max(0, remaining_slots - 1)

          finish_boost(
            caller_id,
            hub_id,
            grant.boostsCount,
            grant.boostTier,
            remaining_slots,
            grant.grantedRecord.expiresAt,
            grant.nextResetAt
          )

        _ ->
          boost_via_kv(caller_id, hub_id, now, expires_at, is_admin, remaining_slots)
      end
    end
  end

  defp boost_via_kv(caller_id, hub_id, now, expires_at, is_admin, remaining_slots) do
    sub_key = "user_subscription_#{caller_id}"
    kv_sub = Kv.get(sub_key, nil)
    kv_slots = to_int(is_map(kv_sub) && (kv_sub["boostSlots"] || kv_sub[:boostSlots]))

    if kv_slots <= 0 and not is_admin do
      {:error, 403,
       %{
         success: false,
         error: "NO_BOOST_SLOTS",
         message:
           "Anda tidak memiliki slot Colony Boost. Beli Slot Boost atau berlangganan Nectar/Royal terlebih dahulu!"
       }}
    else
      remaining_slots =
        if kv_slots > 0 and is_map(kv_sub) do
          next = kv_slots - 1
          Kv.set(sub_key, Map.put(kv_sub, "boostSlots", next))
          next
        else
          if is_admin, do: 99, else: remaining_slots
        end

      State.update(:memory_boosters, fn boosters ->
        boosters = if is_map(boosters), do: boosters, else: %{}
        list = Map.get(boosters, hub_id, [])

        Map.put(
          boosters,
          hub_id,
          list ++
            [
              %{
                id: "bst_#{hub_id}_#{caller_id}_#{System.system_time(:millisecond)}",
                hubId: hub_id,
                userId: caller_id,
                boostCount: 1,
                startedAt: Time.to_js_iso(now),
                expiresAt: Time.to_js_iso(expires_at),
                status: "active",
                source: if(is_admin, do: "manual", else: "subscription"),
                expiredAt: nil
              }
            ]
        )
      end)

      evaluated = State.sync_memory_hub_boosts(hub_id, now)
      count = (evaluated && evaluated.activeBoostsCount) || 0
      tier = (evaluated && evaluated.activeBoostTier) || 0
      next_reset = evaluated && evaluated.nextResetAt
      finish_boost(caller_id, hub_id, count, tier, remaining_slots, expires_at, next_reset)
    end
  end

  defp finish_boost(caller_id, hub_id, count, tier, remaining_slots, expires_at, next_reset) do
    Audit.action(caller_id, hub_id, "SERVER_BOOST", "Tingkat #{tier}", %{
      "_targetId" => hub_id,
      "boostsCount" => count,
      "boostTier" => tier,
      "expiresAt" => expires_at
    })

    Attachments.sync_media_pause_states(%{colonyId: hub_id})

    Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_SERVER_BOOSTED", %{
      "id" => hub_id,
      "boostsCount" => count,
      "boostTier" => tier,
      "userId" => caller_id,
      "nextResetAt" => next_reset
    })

    actor_name = Users.resolve_member_display_name(caller_id)

    SystemMessages.dispatch_colony_system_message(%{
      hubId: hub_id,
      kind: "boost",
      actorId: caller_id,
      actorName: actor_name,
      actorAvatar: nil,
      boostsCount: count,
      boostTier: tier
    })

    {:ok,
     %{
       success: true,
       boostsCount: count,
       boostTier: tier,
       remainingBoostSlots: remaining_slots,
       expiresAt: expires_at,
       nextResetAt: next_reset
     }}
  end

  def get_hub_boost_status(hub_id) do
    Bootstrap.ensure_tables()
    Ledger.get_colony_boost_status(hub_id)
  end

  def update_member_role(caller_id, hub_id, user_id, role) do
    Bootstrap.ensure_tables()

    cond do
      role in [nil, ""] ->
        {:error, 400, %{message: "Role is required"}}

      true ->
        case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony",
               require_2fa_check: true
             ) do
          {:error, error} ->
            {:error, error.status, %{error: error.error, message: error.message}}

          {:ok, _} ->
            Db.query(
              "INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, $4) ON CONFLICT (hub_id, user_id) DO UPDATE SET role = $4",
              ["mem_#{hub_id}_#{user_id}", hub_id, user_id, role]
            )

            State.update(:memory_hub_members, fn members ->
              members = if is_map(members), do: members, else: %{}
              hub_members = Map.get(members, hub_id, %{})
              Map.put(members, hub_id, Map.put(hub_members, user_id, role))
            end)

            Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
              "members",
              State.get(:memory_hub_members)
            )

            Audit.action(
              caller_id,
              hub_id,
              "MEMBER_ROLE_CHANGE",
              Users.resolve_member_display_name(user_id),
              %{
                "_targetId" => user_id,
                "newRole" => role
              }
            )

            Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MEMBER_ROLE_UPDATED", %{
              "hubId" => hub_id,
              "userId" => user_id,
              "role" => role
            })

            {:ok, %{success: true, userId: user_id, role: role}}
        end
    end
  end

  def kick_member(caller_id, hub_id, user_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "kick_members",
           target_user_id: user_id,
           require_2fa_check: true
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        Db.query("DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2", [
          hub_id,
          user_id
        ])

        State.update(:memory_hub_members, fn members ->
          members = if is_map(members), do: members, else: %{}
          hub_members = Map.get(members, hub_id, %{})
          Map.put(members, hub_id, Map.delete(hub_members, user_id))
        end)

        Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
          "members",
          State.get(:memory_hub_members)
        )

        Audit.action(
          caller_id,
          hub_id,
          "MEMBER_KICK",
          Users.resolve_member_display_name(user_id),
          %{
            "_targetId" => user_id
          }
        )

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MEMBER_KICKED", %{
          "hubId" => hub_id,
          "userId" => user_id
        })

        Purge.maybe_purge_empty_hub(hub_id)

        {:ok, %{success: true, userId: user_id}}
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
