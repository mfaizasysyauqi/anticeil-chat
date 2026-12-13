defmodule Anticeil.Features.Community.Webhooks do
  alias Anticeil.Features.Community.Webhooks.{Format, Ingest, Lifecycle, Store, Support}

  def format_webhook_record(row, extras \\ %{}), do: Format.format_webhook_record(row, extras)
  def sync_webhook_kv(webhook), do: Store.sync_webhook_kv(webhook)
  def list_colony_webhooks(colony_id), do: Store.list_colony_webhooks(colony_id)
  def list_my_webhooks(user_id), do: Store.list_my_webhooks(user_id)

  def find_webhook_record(colony_id, webhook_id),
    do: Store.find_webhook_record(colony_id, webhook_id)

  def create_colony_webhook(params), do: Lifecycle.create_colony_webhook(params)
  def update_colony_webhook(params), do: Lifecycle.update_colony_webhook(params)
  def regenerate_webhook_token(params), do: Lifecycle.regenerate_webhook_token(params)
  def delete_colony_webhook(params), do: Lifecycle.delete_colony_webhook(params)

  def prepare_public_webhook_ingest(webhook_id, token, body),
    do: Ingest.prepare_public_webhook_ingest(webhook_id, token, body)

  def get_channel_name(channel_id, fallback \\ "general"),
    do: Support.get_channel_name(channel_id, fallback)

  def get_colony_meta(colony_id), do: Support.get_colony_meta(colony_id)
end
