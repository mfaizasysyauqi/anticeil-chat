defmodule Anticeil.Features.Community.Webhooks.Lifecycle do
  import Anticeil.Features.Community.Webhooks.Support
  alias Anticeil.Features.Community.Webhooks.{Format, Store}
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Core.Db
  alias Anticeil.Core.Kv
  alias Anticeil.Core.Time
  alias Anticeil.Features.Community.Audit

  def create_colony_webhook(params) do
    webhook_id = "wh_#{System.system_time(:millisecond)}_#{random_hex(3)}"
    token = "tok_#{random_hex(20)}"
    clean_name = (params[:name] && String.trim(to_string(params[:name]))) || "Captain Hook"
    now_iso = Time.now_iso()

    Db.query(
      """
      INSERT INTO anticeil_colony_webhooks
      (id, colony_id, channel_id, name, avatar_url, token, enabled, delivery_count, created_by, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, true, 0, $7, NOW(), NOW())
      """,
      [
        webhook_id,
        params.colonyId,
        params.channelId,
        clean_name,
        params[:avatarUrl] || nil,
        token,
        params[:userId] || "me"
      ]
    )

    webhook =
      Format.format_webhook_record(
        %{
          "id" => webhook_id,
          "colonyId" => params.colonyId,
          "channelId" => params.channelId,
          "name" => clean_name,
          "avatarUrl" => params[:avatarUrl] || nil,
          "token" => token,
          "enabled" => true,
          "deliveryCount" => 0,
          "lastUsedAt" => nil,
          "createdBy" => params[:userId] || "me",
          "createdAt" => now_iso,
          "updatedAt" => now_iso
        },
        %{channelName: get_channel_name(params.channelId, "general")}
      )

    Store.sync_webhook_kv(webhook)

    record_audit(params.colonyId, "WEBHOOK_CREATE", params[:actorName] || "Admin", clean_name, %{
      "webhookId" => webhook_id,
      "channelId" => params.channelId
    })

    webhook
  end

  def update_colony_webhook(params) do
    existing = Store.find_webhook_record(params.colonyId, params.webhookId)

    if is_nil(existing) do
      nil
    else
      updates = params[:updates] || %{}
      next_name = name_update(existing, updates)
      next_channel_id = updates[:channelId] || existing.channelId

      next_avatar =
        if Map.has_key?(updates, :avatarUrl), do: updates[:avatarUrl], else: existing.avatarUrl

      next_enabled =
        if is_boolean(updates[:enabled]), do: updates[:enabled], else: existing.enabled

      now_iso = Time.now_iso()

      Db.query(
        """
        UPDATE anticeil_colony_webhooks
        SET name = $1, channel_id = $2, avatar_url = $3, enabled = $4, updated_at = NOW()
        WHERE id = $5 AND colony_id = $6
        """,
        [
          next_name,
          next_channel_id,
          next_avatar || nil,
          next_enabled,
          params.webhookId,
          params.colonyId
        ]
      )

      updated =
        Format.format_webhook_record(
          %{
            "id" => existing.id,
            "colonyId" => existing.colonyId,
            "colonyName" => existing[:colonyName],
            "channelId" => next_channel_id,
            "channelName" => get_channel_name(next_channel_id, existing.channelName),
            "name" => next_name,
            "avatarUrl" => next_avatar,
            "token" => existing.token,
            "enabled" => next_enabled,
            "deliveryCount" => existing.deliveryCount,
            "lastUsedAt" => existing.lastUsedAt,
            "createdBy" => existing.createdBy,
            "createdAt" => existing.createdAt,
            "updatedAt" => now_iso
          },
          %{channelName: get_channel_name(next_channel_id, existing.channelName)}
        )

      Store.sync_webhook_kv(updated)

      record_audit(params.colonyId, "WEBHOOK_UPDATE", params[:actorName] || "Admin", next_name, %{
        "webhookId" => params.webhookId,
        "channelId" => next_channel_id,
        "enabled" => next_enabled
      })

      updated
    end
  end

  def regenerate_webhook_token(params) do
    existing = Store.find_webhook_record(params.colonyId, params.webhookId)

    if is_nil(existing) do
      nil
    else
      next_token = "tok_#{random_hex(20)}"
      now_iso = Time.now_iso()

      Db.query(
        "UPDATE anticeil_colony_webhooks SET token = $1, updated_at = NOW() WHERE id = $2 AND colony_id = $3",
        [
          next_token,
          params.webhookId,
          params.colonyId
        ]
      )

      updated =
        existing
        |> Map.put(:token, next_token)
        |> Map.put(:updatedAt, now_iso)
        |> then(fn record ->
          %{
            record
            | url: "/api/v1/webhooks/#{record.id}/#{next_token}"
          }
        end)

      Store.sync_webhook_kv(updated)

      record_audit(
        params.colonyId,
        "WEBHOOK_TOKEN_REGENERATED",
        params[:actorName] || "Admin",
        existing.name,
        %{"webhookId" => params.webhookId}
      )

      updated
    end
  end

  def delete_colony_webhook(params) do
    Db.query("DELETE FROM anticeil_colony_webhooks WHERE id = $1 AND colony_id = $2", [
      params.webhookId,
      params.colonyId
    ])

    key = "colony_webhooks_#{params.colonyId}"
    list = Kv.get(key, [])
    safe = if is_list(list), do: list, else: []

    Kv.set(
      key,
      Enum.reject(safe, fn w -> is_map(w) and get_field(w, :id) == params.webhookId end)
    )

    Kv.set("colony_webhook_by_id_#{params.webhookId}", nil)

    Db.query("DELETE FROM anticeil_key_value WHERE key = $1", [
      "colony_webhook_by_id_#{params.webhookId}"
    ])

    record_audit(
      params.colonyId,
      "WEBHOOK_DELETE",
      params[:actorName] || "Admin",
      params.webhookId
    )

    %{success: true, id: params.webhookId}
  end

  defp record_audit(colony_id, action, actor_name, target_name, details \\ nil) do
    Audit.record_colony_audit_log(%{
      hubId: colony_id,
      action: action,
      actorName: actor_name,
      targetName: target_name,
      details: details || %{}
    })
  end

  defp name_update(existing, updates) do
    case updates[:name] do
      value when is_binary(value) ->
        if String.trim(value) != "", do: String.trim(value), else: existing.name

      _ ->
        existing.name
    end
  end
end
