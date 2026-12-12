defmodule AnticeilChatApi.Features.Community.Engine.Channels do
  alias AnticeilChatApi.Features.Community.Engine.Channels.{
    Create,
    Format,
    List,
    Meta,
    Permissions,
    Update
  }

  def max_colony_channels, do: Create.max_colony_channels()
  def max_colony_roles, do: Create.max_colony_roles()
  def get_channels(hub_id \\ nil), do: List.get_channels(hub_id)

  def clamp_channel_user_limit(type, user_limit),
    do: Create.clamp_channel_user_limit(type, user_limit)

  def create_channel(caller_id, body), do: Create.create_channel(caller_id, body)
  def resolve_channel_meta(channel_id), do: Meta.resolve_channel_meta(channel_id)

  def update_channel(caller_id, channel_id, body),
    do: Update.update_channel(caller_id, channel_id, body)

  def get_channel_permissions(caller_id, channel_id),
    do: Permissions.get_channel_permissions(caller_id, channel_id)

  def update_channel_permission(caller_id, channel_id, target_id, body),
    do: Permissions.update_channel_permission(caller_id, channel_id, target_id, body)

  def delete_channel_permission(caller_id, channel_id, target_id),
    do: Permissions.delete_channel_permission(caller_id, channel_id, target_id)

  def delete_channel(caller_id, channel_id), do: Update.delete_channel(caller_id, channel_id)

  def format_channel_row(r, resolved_type_override \\ nil),
    do: Format.format_channel_row(r, resolved_type_override)
end
