defmodule Anticeil.Features.Community.Engine.RouteRegistry.Handlers.Creator do
  alias Anticeil.Features.Community.CreatorIntegration
  alias Anticeil.Features.Community.Moderation.Permissions

  def handlers do
    %{
      save_creator_integration: fn ctx ->
        with :ok <- Permissions.assert_colony_manager(ctx.params["hubId"], ctx.user_id) do
          CreatorIntegration.save_creator_integration(
            ctx.params["hubId"],
            ctx.params["provider"],
            ctx.body,
            actor_name(ctx),
            %{user_id: ctx.user_id}
          )
        end
      end,
      sync_creator_integration: fn ctx ->
        with :ok <- Permissions.assert_colony_manager(ctx.params["hubId"], ctx.user_id) do
          CreatorIntegration.sync_creator_integration(
            ctx.params["hubId"],
            ctx.params["provider"],
            ctx.body,
            actor_name(ctx),
            %{user_id: ctx.user_id}
          )
        end
      end,
      announce_creator_live_test: fn ctx ->
        with :ok <- Permissions.assert_colony_manager(ctx.params["hubId"], ctx.user_id) do
          CreatorIntegration.announce_creator_live_test(
            ctx.params["hubId"],
            ctx.params["provider"],
            ctx.body,
            actor_name(ctx)
          )
        end
      end,
      disconnect_creator_integration: fn ctx ->
        with :ok <- Permissions.assert_colony_manager(ctx.params["hubId"], ctx.user_id) do
          CreatorIntegration.disconnect_creator_integration(
            ctx.params["hubId"],
            ctx.params["provider"],
            actor_name(ctx)
          )
        end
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
