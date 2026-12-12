defmodule Anticeil.Features.Community.Engine.ModerationActions.Stats do
  alias Anticeil.Features.Community.Engine.ModerationActions.Support
  alias Anticeil.Features.Community.Engine.Bootstrap
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Moderation.Permissions

  def get_stats(caller_id, hub_id) do
    Bootstrap.ensure_tables()

    permission_block =
      if hub_id not in [nil, "", "anticeil"] do
        case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "view_audit_log") do
          {:ok, _} -> nil
          {:error, error} -> {error.status, error.error, error.message}
        end
      end

    if permission_block do
      {status, error, message} = permission_block
      {:error, status, %{error: error, message: message}}
    else
      {:ok, compute_stats(hub_id)}
    end
  end

  defp compute_stats(hub_id) do
    channels =
      case Db.query(
             "SELECT id, name FROM anticeil_community_channels WHERE hub_id = $1 AND (is_direct_message = false OR is_direct_message IS NULL)",
             [hub_id]
           ) do
        {:ok, rows} -> rows
        _ -> []
      end

    total_channels = length(channels)

    total_members =
      case Db.query(
             "SELECT COUNT(DISTINCT user_id)::int AS cnt FROM anticeil_community_members WHERE hub_id = $1",
             [
               hub_id
             ]
           ) do
        {:ok, [row | _]} -> Support.to_int(row["cnt"])
        _ -> 0
      end

    total_bots =
      case Db.query(
             "SELECT COUNT(*)::int AS cnt FROM anticeil_colony_apps WHERE hub_id = $1 AND enabled = true",
             [
               hub_id
             ]
           ) do
        {:ok, [row | _]} -> Support.to_int(row["cnt"])
        _ -> 0
      end

    channel_ids = Enum.map(channels, & &1["id"])

    message_rows =
      if channel_ids == [] do
        []
      else
        case Db.query(
               "SELECT channel_id, sender_role, count(*)::int as count FROM anticeil_community_messages WHERE channel_id = ANY($1) GROUP BY channel_id, sender_role",
               [channel_ids]
             ) do
          {:ok, rows} -> rows
          _ -> []
        end
      end

    per_channel =
      Enum.reduce(message_rows, %{}, fn row, acc ->
        Map.update(
          acc,
          row["channel_id"],
          Support.to_int(row["count"]),
          &(&1 + Support.to_int(row["count"]))
        )
      end)

    total_messages = per_channel |> Map.values() |> Enum.sum()

    bot_messages =
      message_rows
      |> Enum.filter(&(&1["sender_role"] == "bot"))
      |> Enum.reduce(0, fn row, acc -> acc + Support.to_int(row["count"]) end)

    channel_activity =
      channels
      |> Enum.map(fn ch ->
        %{
          "channelId" => ch["id"],
          "channelName" => ch["name"],
          "messageCount" => Map.get(per_channel, ch["id"], 0)
        }
      end)
      |> Enum.sort_by(& &1["messageCount"], :desc)

    %{
      totalMessages: total_messages,
      totalChannels: total_channels,
      totalMembers: total_members,
      totalBots: total_bots,
      botMessages: bot_messages,
      channelActivity: channel_activity
    }
  end
end
