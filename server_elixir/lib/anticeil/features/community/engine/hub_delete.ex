defmodule Anticeil.Features.Community.Engine.HubDelete do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Engine.{Bootstrap}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Realtime

  @dependent_deletes [
    {"DELETE FROM anticeil_colony_apps WHERE hub_id = $1", 1},
    {"DELETE FROM anticeil_assignments WHERE hub_id = $1", 1},
    {"DELETE FROM anticeil_calendar_events WHERE hub_id = $1", 1},
    {"DELETE FROM anticeil_community_messages WHERE channel_id IN (SELECT id FROM anticeil_community_channels WHERE hub_id = $1)",
     1},
    {"DELETE FROM anticeil_community_channels WHERE hub_id = $1", 1},
    {"DELETE FROM anticeil_community_members WHERE hub_id = $1", 1},
    {"DELETE FROM anticeil_community_roles WHERE hub_id = $1", 1},
    {"DELETE FROM anticeil_community_invites WHERE hub_id = $1", 1},
    {"DELETE FROM anticeil_community_bans WHERE hub_id = $1", 1},
    {"DELETE FROM anticeil_community_audit_log WHERE hub_id = $1", 1}
  ]

  def delete_hub(caller_id, hub_id) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      platform_id = State.resolve_platform_id(nil, %{}, %{}, %{})

      cond do
        hub_id == "anticeil" ->
          {:error, 403, %{message: "Colony resmi Anticeil tidak dapat dihapus."}}

        true ->
          case Db.query("SELECT owner_id FROM anticeil_community_hubs WHERE id = $1 LIMIT 1", [
                 hub_id
               ]) do
            {:ok, [row | _]} ->
              owner_id = row["owner_id"]

              if owner_id && owner_id != caller_id do
                {:error, 403,
                 %{message: "Hanya Pemilik Colony yang berhak menghapus Colony ini."}}
              else
                perform_delete(hub_id, platform_id)
              end

            _ ->
              {:error, 404, %{message: "Colony tidak ditemukan."}}
          end
      end
    end
  end

  defp perform_delete(hub_id, platform_id) do
    Enum.each(@dependent_deletes, fn {sql, _} -> Db.query(sql, [hub_id]) end)

    Db.query(
      "DELETE FROM anticeil_community_hubs WHERE id = $1 AND (platform_id = $2 OR platform_id IS NULL)",
      [
        hub_id,
        platform_id
      ]
    )

    State.update(:memory_hubs, fn hubs ->
      Enum.reject(hubs || [], &(is_map(&1) and &1["id"] == hub_id))
    end)

    State.update(:memory_channels, fn channels ->
      Enum.reject(
        channels || [],
        &(is_map(&1) and (&1["hubId"] == hub_id or &1["colonyId"] == hub_id))
      )
    end)

    for store <- [
          :memory_hub_members,
          :memory_roles,
          :memory_invites,
          :memory_bans
        ] do
      State.update(store, &Map.delete(&1 || %{}, hub_id))
    end

    for {store, state_key} <- [
          {"hubs", :memory_hubs},
          {"channels", :memory_channels},
          {"members", :memory_hub_members},
          {"roles", :memory_roles},
          {"invites", :memory_invites},
          {"bans", :memory_bans}
        ] do
      Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
        store,
        State.get(state_key)
      )
    end

    Realtime.emit_global("COMMUNITY_HUB_DELETED", %{"id" => hub_id})
    {:ok, %{success: true, id: hub_id}}
  end
end
