defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityChannels.WebhookActions do
  import Anticeil.Features.Community.Presentation.Controllers.CommunityChannels.Support

  use AnticeilWeb, :controller

  def update_webhook(conn, %{"colonyId" => colony_id, "webhookId" => webhook_id} = body) do
    with_colony_manager(conn, colony_id, fn _caller_id, conn ->
      updates =
        %{}
        |> then(fn u ->
          if Map.has_key?(body, "avatarUrl"),
            do: Map.put(u, :avatarUrl, body["avatarUrl"]),
            else: u
        end)
        |> then(fn u ->
          if Map.has_key?(body, "name"), do: Map.put(u, :name, body["name"]), else: u
        end)
        |> then(fn u ->
          if Map.has_key?(body, "channelId"),
            do: Map.put(u, :channelId, body["channelId"]),
            else: u
        end)
        |> then(fn u ->
          if Map.has_key?(body, "enabled"), do: Map.put(u, :enabled, body["enabled"]), else: u
        end)

      actor_name = (conn.assigns[:principal] || %{})["name"] || "Admin"

      updated =
        Anticeil.Features.Community.Webhooks.update_colony_webhook(%{
          colonyId: colony_id,
          webhookId: webhook_id,
          updates: updates,
          actorName: actor_name
        })

      if updated do
        json(conn, updated)
      else
        conn |> put_status(404) |> json(%{error: "Webhook tidak ditemukan."})
      end
    end)
  end

  def regenerate_webhook_token(conn, %{"colonyId" => colony_id, "webhookId" => webhook_id}) do
    with_colony_manager(conn, colony_id, fn _caller_id, conn ->
      actor_name = (conn.assigns[:principal] || %{})["name"] || "Admin"

      updated =
        Anticeil.Features.Community.Webhooks.regenerate_webhook_token(%{
          colonyId: colony_id,
          webhookId: webhook_id,
          actorName: actor_name
        })

      if updated do
        json(conn, updated)
      else
        conn |> put_status(404) |> json(%{error: "Webhook tidak ditemukan."})
      end
    end)
  end
end
