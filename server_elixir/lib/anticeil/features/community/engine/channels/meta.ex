defmodule AnticeilChatApi.Features.Community.Engine.Channels.Meta do
  alias AnticeilChatApi.Core.Db
  alias AnticeilChatApi.Features.Community.Engine.State

  def resolve_channel_meta(channel_id) do
    case Db.query("SELECT * FROM anticeil_community_channels WHERE id = $1 LIMIT 1", [channel_id]) do
      {:ok, [row | _]} ->
        %{
          hubId: row["hub_id"],
          hubName: hub_name(row["hub_id"]),
          name: row["name"],
          channelName: row["name"],
          row: row
        }

      _ ->
        case Enum.find(
               State.get(:memory_channels) || [],
               &(is_map(&1) and &1["id"] == channel_id)
             ) do
          nil ->
            nil

          channel ->
            hub_id = channel["hubId"] || channel["colonyId"]

            %{
              hubId: hub_id,
              hubName: memory_hub_name(hub_id),
              name: channel["name"],
              channelName: channel["name"],
              row: channel
            }
        end
    end
  end

  defp hub_name(nil), do: nil

  defp hub_name(hub_id) do
    case Db.query("SELECT name FROM anticeil_community_hubs WHERE id = $1 LIMIT 1", [hub_id]) do
      {:ok, [%{"name" => name} | _]} -> name
      _ -> memory_hub_name(hub_id)
    end
  end

  defp memory_hub_name(hub_id) do
    State.get(:memory_hubs)
    |> List.wrap()
    |> Enum.find(&(is_map(&1) and &1["id"] == hub_id))
    |> then(&(&1 && &1["name"]))
  end
end
