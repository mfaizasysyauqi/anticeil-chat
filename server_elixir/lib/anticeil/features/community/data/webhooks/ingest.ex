defmodule Anticeil.Features.Community.Webhooks.Ingest do
  import Anticeil.Features.Community.Webhooks.Support
  alias Anticeil.Features.Community.Webhooks.{Format, Store}
  alias Anticeil.Core.Db
  alias Anticeil.Core.Kv
  alias Anticeil.Core.Time

  defp token_matches?(expected, provided) do
    expected = to_string(expected || "")
    provided = to_string(provided || "")

    expected != "" and byte_size(expected) == byte_size(provided) and
      :crypto.hash_equals(expected, provided)
  end

  def prepare_public_webhook_ingest(webhook_id, token, body) do
    webhook =
      case Db.query("SELECT * FROM anticeil_colony_webhooks WHERE id = $1 LIMIT 1", [webhook_id]) do
        {:ok, [row | _]} -> Format.format_webhook_record(row)
        _ -> nil
      end

    webhook =
      webhook ||
        case Kv.get("colony_webhook_by_id_#{webhook_id}", nil) do
          %{} = kv_hook -> Format.format_webhook_record(kv_hook)
          _ -> nil
        end

    cond do
      is_nil(webhook) or not token_matches?(webhook.token, token) ->
        {:error, 404, %{error: "Webhook tidak ditemukan atau token tidak valid."}}

      webhook.enabled == false ->
        {:error, 403,
         %{
           error: "WEBHOOK_DISABLED",
           message:
             "Webhook ini sedang dijeda. Aktifkan kembali di pengaturan Integrasi untuk menerima payload."
         }}

      true ->
        %{content: content, attachments: attachments} =
          Anticeil.Features.Community.Usecases.BuildEmbedAttachmentsAndText.build(body)

        if content == "" and attachments == [] do
          {:error, 400, %{error: "content, embeds, or attachments required"}}
        else
          next_count = to_int(webhook.deliveryCount) + 1
          now_iso = Time.now_iso()

          Db.query(
            "UPDATE anticeil_colony_webhooks SET delivery_count = COALESCE(delivery_count, 0) + 1, last_used_at = NOW(), updated_at = NOW() WHERE id = $1",
            [webhook.id]
          )

          updated =
            Format.format_webhook_record(%{
              "id" => webhook.id,
              "colonyId" => webhook.colonyId,
              "channelId" => webhook.channelId,
              "channelName" => webhook.channelName,
              "name" => webhook.name,
              "avatarUrl" => webhook.avatarUrl,
              "token" => webhook.token,
              "enabled" => webhook.enabled,
              "deliveryCount" => next_count,
              "lastUsedAt" => now_iso,
              "createdBy" => webhook.createdBy,
              "createdAt" => webhook.createdAt,
              "updatedAt" => now_iso
            })

          Store.sync_webhook_kv(updated)

          bot_name =
            (body["username"] || body["botName"] || updated.name)
            |> to_string()
            |> String.trim()

          bot_avatar = body["avatar_url"] || body["botAvatar"] || updated.avatarUrl || nil

          forward_body =
            body
            |> Map.put("channelId", updated.channelId)
            |> Map.put("hubId", updated.colonyId)
            |> Map.put("botName", bot_name)
            |> Map.put("botAvatar", bot_avatar)
            |> Map.put("content", content)
            |> Map.put("attachments", attachments)

          {:ok, %{webhook: updated, forwardBody: forward_body}}
        end
    end
  end
end
