defmodule AnticeilChatApi.Features.Users.Identity.Types do
  @identity_cooldown_days 14
  @identity_cooldown_ms @identity_cooldown_days * 24 * 60 * 60 * 1000

  def identity_cooldown_days, do: @identity_cooldown_days
  def identity_cooldown_ms, do: @identity_cooldown_ms
end
