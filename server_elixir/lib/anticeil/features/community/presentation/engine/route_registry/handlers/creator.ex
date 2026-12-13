defmodule Anticeil.Features.Community.Engine.RouteRegistry.Handlers.Creator do
  alias Anticeil.Features.Community.CreatorIntegration

  def handlers do
    %{
      save_creator_integration: fn ctx ->
        CreatorIntegration.save_creator_integration(
          ctx.params["hubId"],
          ctx.params["provider"],
          ctx.body,
          actor_name(ctx),
          %{user_id: ctx.user_id}
        )
      end,
      sync_creator_integration: fn ctx ->
        CreatorIntegration.sync_creator_integration(
          ctx.params["hubId"],
          ctx.params["provider"],
          ctx.body,
          actor_name(ctx),
          %{user_id: ctx.user_id}
        )
      end,
      announce_creator_live_test: fn ctx ->
        CreatorIntegration.announce_creator_live_test(
          ctx.params["hubId"],
          ctx.params["provider"],
          ctx.body,
          actor_name(ctx)
        )
      end,
      disconnect_creator_integration: fn ctx ->
        CreatorIntegration.disconnect_creator_integration(
          ctx.params["hubId"],
          ctx.params["provider"],
          actor_name(ctx)
        )
      end
    }
  end

  defp actor_name(ctx) do
    principal = ctx.principal

    if is_map(principal) do
      principal["name"] || principal["email"] || "Admin"
    else
      "Admin"
    end
  end
end
