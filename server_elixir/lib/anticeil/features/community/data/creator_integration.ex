defmodule Anticeil.Features.Community.CreatorIntegration do
  alias Anticeil.Features.Community.CreatorIntegration.{
    Channels,
    Live,
    Save,
    Store,
    Sync,
    SyncEmotes,
    SyncRoles
  }

  def normalize_creator_channel(provider, raw_input),
    do: Channels.normalize_creator_channel(provider, raw_input)

  def verify_creator_channel_public(provider, normalized, options \\ %{}),
    do: Channels.verify_creator_channel_public(provider, normalized, options)

  def get_hub_integrations_record(hub_id), do: Store.get_hub_integrations_record(hub_id)

  def persist_hub_integrations_record(hub_id, integrations),
    do: Store.persist_hub_integrations_record(hub_id, integrations)

  def save_creator_integration(hub_id, provider, body, actor_name \\ nil, opts \\ %{}),
    do: Save.save_creator_integration(hub_id, provider, body, actor_name, opts)

  def announce_creator_live_test(hub_id, provider, body \\ %{}, actor_name \\ nil),
    do: Live.announce_creator_live_test(hub_id, provider, body, actor_name)

  def disconnect_creator_integration(hub_id, provider, actor_name \\ nil),
    do: Live.disconnect_creator_integration(hub_id, provider, actor_name)

  def ensure_creator_role(
        hub_id,
        provider,
        requested_role_id,
        requested_role_name,
        actor_name \\ nil
      ),
      do:
        SyncRoles.ensure_creator_role(
          hub_id,
          provider,
          requested_role_id,
          requested_role_name,
          actor_name
        )

  def list_colony_member_roles_map(hub_id), do: SyncRoles.list_colony_member_roles_map(hub_id)

  def assign_member_role_dual(hub_id, user_id, role_id),
    do: SyncRoles.assign_member_role_dual(hub_id, user_id, role_id)

  def sync_twitch_custom_emotes(
        hub_id,
        account_name,
        channel_url,
        explicit_emotes \\ nil,
        skip_public_lookup \\ false
      ),
      do:
        SyncEmotes.sync_twitch_custom_emotes(
          hub_id,
          account_name,
          channel_url,
          explicit_emotes,
          skip_public_lookup
        )

  def sync_creator_integration(hub_id, provider, body \\ %{}, actor_name \\ nil, opts \\ %{}),
    do: Sync.sync_creator_integration(hub_id, provider, body, actor_name, opts)
end
