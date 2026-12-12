defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityChannels.ThreadActions do
  import Anticeil.Features.Community.Presentation.Controllers.CommunityChannels.Support
  alias Anticeil.Core.Db
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Community.Moderation.Permissions

  use AnticeilWeb, :controller

  def update_thread(conn, %{"channelId" => channel_id, "threadId" => thread_id} = body) do
    with_channel_user(conn, channel_id, fn user_id, conn, access ->
      key = "colony_threads_#{channel_id}"
      list = Kv.get(key, [])
      list = if is_list(list), do: list, else: []
      target = Enum.find(list, &(is_map(&1) and &1["id"] == thread_id))

      is_author =
        is_map(target) and target["authorId"] != nil and to_string(target["authorId"]) == user_id

      if not is_author and access[:hubId] do
        case Permissions.assert_colony_moderation_permission(
               access.hubId,
               user_id,
               "manage_messages"
             ) do
          {:error, error} ->
            conn
            |> put_status(error.status)
            |> json(%{error: error.error, message: error.message})

          {:ok, _} ->
            apply_thread_update(conn, key, list, thread_id, body)
        end
      else
        apply_thread_update(conn, key, list, thread_id, body)
      end
    end)
  end

  defp apply_thread_update(conn, key, list, thread_id, body) do
    next_title = body["title"] || body["name"]
    next_content = body["content"] || body["description"]

    Db.query(
      "UPDATE anticeil_community_threads SET title = COALESCE($1, title), content = COALESCE($2, content), is_locked = COALESCE($3, is_locked), updated_at = NOW() WHERE id = $4",
      [
        next_title,
        next_content,
        if(is_boolean(body["isLocked"]), do: body["isLocked"], else: nil),
        thread_id
      ]
    )

    updated =
      Enum.map(list, fn thread ->
        if is_map(thread) and thread["id"] == thread_id do
          thread
          |> Map.merge(body)
          |> then(fn t ->
            if next_title,
              do: t |> Map.put("title", next_title) |> Map.put("name", next_title),
              else: t
          end)
          |> then(fn t ->
            if next_content,
              do: t |> Map.put("content", next_content) |> Map.put("description", next_content),
              else: t
          end)
        else
          thread
        end
      end)

    Kv.set(key, updated)

    json(
      conn,
      Enum.find(updated, &(is_map(&1) and &1["id"] == thread_id)) ||
        Map.merge(%{"success" => true, "id" => thread_id}, body)
    )
  end

  def delete_thread(conn, %{"channelId" => channel_id, "threadId" => thread_id}) do
    with_channel_user(conn, channel_id, fn user_id, conn, access ->
      key = "colony_threads_#{channel_id}"
      list = Kv.get(key, [])
      list = if is_list(list), do: list, else: []
      target = Enum.find(list, &(is_map(&1) and &1["id"] == thread_id))

      is_author =
        is_map(target) and target["authorId"] != nil and to_string(target["authorId"]) == user_id

      permitted =
        if not is_author and access[:hubId] do
          match?(
            {:ok, _},
            Permissions.assert_colony_moderation_permission(
              access.hubId,
              user_id,
              "manage_messages"
            )
          )
        else
          true
        end

      if permitted do
        Db.query("DELETE FROM anticeil_community_messages WHERE channel_id = $1", [thread_id])
        Db.query("DELETE FROM anticeil_community_threads WHERE id = $1", [thread_id])
        Kv.set(key, Enum.reject(list, &(is_map(&1) and &1["id"] == thread_id)))
        json(conn, %{success: true, id: thread_id})
      else
        case Permissions.assert_colony_moderation_permission(
               access.hubId,
               user_id,
               "manage_messages"
             ) do
          {:error, error} ->
            conn
            |> put_status(error.status)
            |> json(%{error: error.error, message: error.message})

          {:ok, _} ->
            json(conn, %{success: false})
        end
      end
    end)
  end
end
