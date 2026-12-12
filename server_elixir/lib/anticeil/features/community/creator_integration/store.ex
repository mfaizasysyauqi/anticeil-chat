defmodule Anticeil.Features.Community.CreatorIntegration.Store do
  def get_hub_integrations_record(hub_id) do
    from_db =
      case Anticeil.Core.Db.query(
             "SELECT integrations FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
             [hub_id]
           ) do
        {:ok, [row | _]} ->
          case Anticeil.Features.Community.Runtime.parse_json_safe(
                 row["integrations"],
                 %{}
               ) do
            %{} = parsed -> parsed
            _ -> nil
          end

        _ ->
          nil
      end

    from_db ||
      case Enum.find(
             Anticeil.Features.Community.Runtime.State.get(:memory_hubs) || [],
             &(is_map(&1) and &1["id"] == hub_id)
           ) do
        %{"integrations" => integrations} when is_map(integrations) -> integrations
        _ -> nil
      end ||
      case Anticeil.Core.Kv.get("colony_integrations_#{hub_id}", nil) do
        %{} = kv_int -> kv_int
        _ -> %{}
      end
  end

  def persist_hub_integrations_record(hub_id, integrations) do
    Anticeil.Core.Db.query(
      "UPDATE anticeil_community_hubs SET integrations = $1, updated_at = NOW() WHERE id = $2",
      [Jason.encode!(integrations), hub_id]
    )

    Anticeil.Features.Community.Runtime.State.update(:memory_hubs, fn hubs ->
      Enum.map(hubs || [], fn hub ->
        if is_map(hub) and hub["id"] == hub_id,
          do: Map.put(hub, "integrations", integrations),
          else: hub
      end)
    end)

    Anticeil.Core.Kv.set("colony_integrations_#{hub_id}", integrations)

    Anticeil.Realtime.emit_global("COMMUNITY_HUB_UPDATED", %{
      "id" => hub_id,
      "integrations" => integrations
    })

    integrations
  end
end
