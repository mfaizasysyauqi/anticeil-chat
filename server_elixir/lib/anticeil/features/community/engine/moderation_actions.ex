defmodule Anticeil.Features.Community.Engine.ModerationActions do
  alias Anticeil.Features.Community.Engine.ModerationActions.{AuditLog, Bans, Stats, Timeouts}

  def get_bans(caller_id, hub_id), do: Bans.get_bans(caller_id, hub_id)
  def create_ban(caller_id, hub_id, body), do: Bans.create_ban(caller_id, hub_id, body)
  def delete_ban(caller_id, hub_id, user_id), do: Bans.delete_ban(caller_id, hub_id, user_id)

  def get_timeouts(caller_id, hub_id), do: Timeouts.get_timeouts(caller_id, hub_id)

  def timeout_member(caller_id, hub_id, user_id, body),
    do: Timeouts.timeout_member(caller_id, hub_id, user_id, body)

  def remove_timeout(caller_id, hub_id, user_id),
    do: Timeouts.remove_timeout(caller_id, hub_id, user_id)

  def get_audit_log(caller_id, hub_id, query \\ %{}),
    do: AuditLog.get_audit_log(caller_id, hub_id, query)

  def get_stats(caller_id, hub_id), do: Stats.get_stats(caller_id, hub_id)
end
