defmodule Anticeil.Features.Community.Webhooks.Format do
  import Anticeil.Features.Community.Webhooks.Support
  alias Anticeil.Core.Time

  def format_webhook_record(row, extras \\ %{}) do
    id = fetch(row, :id, :id)
    token = fetch(row, :token, :token)

    base = %{
      id: id,
      colonyId: fetch(row, :colony_id, :colonyId)
    }

    base =
      if extras[:colonyName],
        do: Map.put(base, :colonyName, extras[:colonyName]),
        else: base

    base =
      if Map.has_key?(extras, :colonyIcon),
        do: Map.put(base, :colonyIcon, extras[:colonyIcon]),
        else: base

    channel_id = fetch(row, :channel_id, :channelId)

    base
    |> Map.put(:channelId, channel_id)
    |> Map.put(
      :channelName,
      extras[:channelName] || fetch(row, :channel_name, :channelName) ||
        get_channel_name(channel_id, "general")
    )
    |> Map.put(:name, fetch(row, :name, :name) || "Captain Hook")
    |> Map.put(:avatarUrl, fetch(row, :avatar_url, :avatarUrl))
    |> Map.put(:token, token)
    |> Map.put(:url, "/api/v1/webhooks/#{id}/#{token}")
    |> Map.put(
      :enabled,
      case fetch(row, :enabled, :enabled) do
        nil -> true
        value -> value in [true, "true", "t", 1]
      end
    )
    |> Map.put(:deliveryCount, to_int(fetch(row, :delivery_count, :deliveryCount)))
    |> Map.put(:lastUsedAt, fetch(row, :last_used_at, :lastUsedAt))
    |> Map.put(:createdBy, fetch(row, :created_by, :createdBy) || "me")
    |> Map.put(:createdAt, Time.to_js_iso(fetch(row, :created_at, :createdAt)) || Time.now_iso())
    |> Map.put(
      :updatedAt,
      Time.to_js_iso(fetch(row, :updated_at, :updatedAt)) ||
        Time.to_js_iso(fetch(row, :created_at, :createdAt)) || Time.now_iso()
    )
  end
end
