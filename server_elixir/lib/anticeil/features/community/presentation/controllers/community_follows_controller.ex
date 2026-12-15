defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityFollowsController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Community.{Crosspost, Follows}
  alias Anticeil.Features.Community.Moderation.Permissions

  def announcement_channels(conn, _params) do
    json(conn, Follows.list_announcement_channels())
  end

  def list_followed(conn, %{"colonyId" => colony_id} = params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, _user_id, conn} ->
        channel_filter = params["channelId"]
        json(conn, Follows.list_followed_channels(colony_id, channel_filter))
    end
  end

  def update_followed(conn, %{"colonyId" => colony_id, "followId" => follow_id} = body) do
    with_colony_manager(conn, colony_id, fn _caller_id, conn ->
      updates =
        %{}
        |> then(fn u ->
          if Map.has_key?(body, "targetChannelId"),
            do: Map.put(u, :targetChannelId, body["targetChannelId"]),
            else: u
        end)
        |> then(fn u ->
          if Map.has_key?(body, "targetChannelName"),
            do: Map.put(u, :targetChannelName, body["targetChannelName"]),
            else: u
        end)
        |> then(fn u ->
          if Map.has_key?(body, "enabled"), do: Map.put(u, :enabled, body["enabled"]), else: u
        end)

      case Follows.update_followed_channel(%{
             colonyId: colony_id,
             followId: follow_id,
             updates: updates
           }) do
        nil ->
          conn
          |> put_status(404)
          |> json(%{
            error: "FOLLOW_NOT_FOUND",
            message: "Saluran yang diikuti tidak ditemukan."
          })

        {:error, message} ->
          conn
          |> put_status(400)
          |> json(%{error: "INVALID_FOLLOW_TARGET", message: message})

        updated ->
          json(conn, updated)
      end
    end)
  end

  def test_followed(conn, %{"colonyId" => colony_id, "followId" => follow_id}) do
    with_colony_manager(conn, colony_id, fn _caller_id, conn ->
      actor_name = (conn.assigns[:principal] || %{})["name"] || "Admin"

      case Crosspost.test_followed_channel(%{
             colonyId: colony_id,
             followId: follow_id,
             actorName: actor_name
           }) do
        nil ->
          conn |> put_status(404) |> json(%{error: "Saluran yang diikuti tidak ditemukan."})

        %{ok: false} = result ->
          conn
          |> put_status(result.status)
          |> json(%{error: result.error, message: result.message})

        result ->
          json(conn, result)
      end
    end)
  end

  def delete_followed(conn, %{"colonyId" => colony_id, "followId" => follow_id}) do
    with_colony_manager(conn, colony_id, fn _caller_id, conn ->
      json(conn, Follows.unfollow_channel(%{colonyId: colony_id, followId: follow_id}))
    end)
  end

  def follow_channel(conn, %{"channelId" => param_source_channel_id} = body) do
    with_user(conn, fn caller_id, conn ->
      target_colony_id = to_string(body["targetColonyId"] || body["colonyId"] || "")
      target_channel_id = to_string(body["targetChannelId"] || "")
      source_channel_id = to_string(body["sourceChannelId"] || param_source_channel_id || "")

      if target_colony_id == "" or target_channel_id == "" or source_channel_id == "" do
        conn
        |> put_status(400)
        |> json(%{error: "targetColonyId, targetChannelId, and sourceChannelId are required"})
      else
        case Permissions.assert_colony_moderation_permission(
               target_colony_id,
               caller_id,
               "manage_colony"
             ) do
          {:error, error} ->
            conn
            |> put_status(error.status)
            |> json(%{error: error.error, message: error.message})

          {:ok, %{callerId: caller_id}} ->
            actor_name = (conn.assigns[:principal] || %{})["name"] || "Admin"

            Follows.follow_announcement_channel(%{
              sourceChannelId: source_channel_id,
              targetColonyId: target_colony_id,
              targetChannelId: target_channel_id,
              body: body,
              userId: caller_id,
              actorName: actor_name
            })
            |> reply_follow_result(conn)
        end
      end
    end)
  end

  defp reply_follow_result({:error, :invalid_source, message}, conn) do
    conn
    |> put_status(403)
    |> json(%{error: "INVALID_FOLLOW_SOURCE", message: message})
  end

  defp reply_follow_result({:error, :invalid_target, message}, conn) do
    conn
    |> put_status(400)
    |> json(%{error: "INVALID_FOLLOW_TARGET", message: message})
  end

  defp reply_follow_result(record, conn), do: json(conn, record)

  defp with_colony_manager(conn, colony_id, fun) do
    with_user(conn, fn caller_id, conn ->
      case Permissions.assert_colony_moderation_permission(colony_id, caller_id, "manage_colony") do
        {:error, error} ->
          conn |> put_status(error.status) |> json(%{error: error.error, message: error.message})

        {:ok, _} ->
          fun.(caller_id, conn)
      end
    end)
  end

  defp with_user(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end
end
