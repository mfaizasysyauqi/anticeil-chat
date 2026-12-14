defmodule Anticeil.Features.Community.Engine.HubDelete do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Engine.{Bootstrap, Purge}
  alias Anticeil.Features.Community.Runtime.State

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
    case Db.query("SELECT platform_id FROM anticeil_community_hubs WHERE id = $1 LIMIT 1", [
           hub_id
         ]) do
      {:ok, [row | _]} ->
        if row["platform_id"] in [nil, platform_id] do
          Purge.purge_hub(hub_id)
          Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_HUB_DELETED", %{"id" => hub_id})
          {:ok, %{success: true, id: hub_id}}
        else
          {:error, 404, %{message: "Colony tidak ditemukan."}}
        end

      _ ->
        {:error, 404, %{message: "Colony tidak ditemukan."}}
    end
  end
end
