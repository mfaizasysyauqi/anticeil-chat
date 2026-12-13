defmodule Anticeil.Features.Community.Webhooks.Store do
  import Anticeil.Features.Community.Webhooks.Support
  alias Anticeil.Features.Community.Webhooks.Format
  alias Anticeil.Core.Db
  alias Anticeil.Core.Kv

  def sync_webhook_kv(webhook) do
    key = "colony_webhooks_#{webhook.colonyId}"
    list = Kv.get(key, [])
    safe = if is_list(list), do: list, else: []

    next =
      [webhook | Enum.reject(safe, fn w -> is_map(w) and get_field(w, :id) == webhook.id end)]

    Kv.set(key, next)
    Kv.set("colony_webhook_by_id_#{webhook.id}", webhook)
    webhook
  end

  def list_colony_webhooks(colony_id) do
    db_rows =
      case Db.query(
             """
             SELECT w.*, c.name AS channel_name
             FROM anticeil_colony_webhooks w
             LEFT JOIN anticeil_community_channels c ON c.id = w.channel_id
             WHERE w.colony_id = $1
             ORDER BY w.created_at DESC
             """,
             [colony_id]
           ) do
        {:ok, rows} when rows != [] -> Enum.map(rows, &Format.format_webhook_record/1)
        _ -> nil
      end

    db_rows ||
      case Kv.get("colony_webhooks_#{colony_id}", []) do
        list when is_list(list) ->
          Enum.map(list, fn w ->
            Format.format_webhook_record(w, %{
              channelName:
                get_channel_name(
                  get_field(w, :channelId),
                  get_field(w, :channelName) || "general"
                )
            })
          end)

        _ ->
          []
      end
  end

  def list_my_webhooks(user_id) do
    if user_id in [nil, "", "default-user"] do
      []
    else
      db_rows =
        case Db.query(
               """
               SELECT w.*, c.name AS channel_name, h.name AS colony_name, h.icon_url AS colony_icon
               FROM anticeil_colony_webhooks w
               LEFT JOIN anticeil_community_channels c ON c.id = w.channel_id
               LEFT JOIN anticeil_community_hubs h ON h.id = w.colony_id
               WHERE w.created_by = $1
               ORDER BY w.created_at DESC
               """,
               [user_id]
             ) do
          {:ok, rows} when rows != [] ->
            Enum.map(rows, fn r ->
              Format.format_webhook_record(r, %{
                colonyName: r["colony_name"] || "Colony",
                colonyIcon: r["colony_icon"] || nil
              })
            end)

          _ ->
            nil
        end

      if db_rows do
        db_rows
      else
        collected =
          Kv.entries()
          |> Enum.flat_map(fn {key, val} ->
            if String.starts_with?(key, "colony_webhooks_") and is_list(val) do
              Enum.flat_map(val, fn w ->
                if is_map(w) and get_field(w, :createdBy) == user_id do
                  colony_id = get_field(w, :colonyId)
                  colony_meta = get_colony_meta(colony_id)

                  [
                    Format.format_webhook_record(w, %{
                      colonyName: colony_meta.name,
                      colonyIcon: colony_meta.icon,
                      channelName:
                        get_channel_name(
                          get_field(w, :channelId),
                          get_field(w, :channelName) || "general"
                        )
                    })
                  ]
                else
                  []
                end
              end)
            else
              []
            end
          end)

        Enum.sort_by(collected, & &1.createdAt, :desc)
      end
    end
  end

  def find_webhook_record(colony_id, webhook_id) do
    db_row =
      case Db.query(
             """
             SELECT w.*, c.name AS channel_name
             FROM anticeil_colony_webhooks w
             LEFT JOIN anticeil_community_channels c ON c.id = w.channel_id
             WHERE w.id = $1 AND w.colony_id = $2 LIMIT 1
             """,
             [webhook_id, colony_id]
           ) do
        {:ok, [row | _]} -> Format.format_webhook_record(row)
        _ -> nil
      end

    db_row ||
      case Kv.get("colony_webhooks_#{colony_id}", []) do
        list when is_list(list) ->
          case Enum.find(list, &(is_map(&1) and get_field(&1, :id) == webhook_id)) do
            nil -> nil
            hit -> Format.format_webhook_record(hit)
          end

        _ ->
          nil
      end
  end
end
