defmodule AnticeilWeb.StoriesController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Stories.Data.Stories
  alias Anticeil.Realtime.Broadcast

  defp broadcast_story(user_id, story_id, action) do
    Broadcast.emit_global("STORY_UPDATED", %{
      "userId" => user_id,
      "storyId" => story_id,
      "action" => action
    })
  end

  def index(conn, _params) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      json(conn, %{success: true, stories: Stories.list_for_user(user_id)})
    else
      {:error, conn} -> conn
    end
  end

  def create(conn, body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case Stories.create(user_id, body) do
        {:ok, story} ->
          broadcast_story(user_id, story["id"], "created")
          json(conn, %{success: true, story: story})

        {:error, message} ->
          conn
          |> put_status(400)
          |> json(%{success: false, message: to_string(message)})
      end
    else
      {:error, conn} -> conn
    end
  end

  def update(conn, %{"id" => id} = body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case Stories.update(user_id, id, body) do
        {:ok, story} ->
          broadcast_story(user_id, story["id"], "updated")
          json(conn, %{success: true, story: story})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Story tidak ditemukan."})

        {:error, message} ->
          conn
          |> put_status(400)
          |> json(%{success: false, message: to_string(message)})
      end
    else
      {:error, conn} -> conn
    end
  end

  def delete(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case Stories.delete(user_id, id) do
        :ok ->
          broadcast_story(user_id, id, "deleted")
          json(conn, %{success: true})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Story tidak ditemukan."})
      end
    else
      {:error, conn} -> conn
    end
  end

  def view(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case Stories.mark_viewed(user_id, id) do
        :ok ->
          json(conn, %{success: true})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Story tidak ditemukan."})
      end
    else
      {:error, conn} -> conn
    end
  end

  def react(conn, %{"id" => id} = body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case Stories.react(user_id, id, body["emoji"]) do
        :ok ->
          broadcast_story(user_id, id, "reacted")
          json(conn, %{success: true})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Story tidak ditemukan."})

        {:error, message} ->
          conn
          |> put_status(400)
          |> json(%{success: false, message: to_string(message)})
      end
    else
      {:error, conn} -> conn
    end
  end

  def unreact(conn, %{"id" => id, "emoji" => emoji}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      Stories.unreact(user_id, id, emoji)
      broadcast_story(user_id, id, "unreacted")
      json(conn, %{success: true})
    else
      {:error, conn} -> conn
    end
  end

  def viewers(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case Stories.viewers(user_id, id) do
        {:ok, viewers} ->
          json(conn, %{success: true, viewers: viewers})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Story tidak ditemukan."})
      end
    else
      {:error, conn} -> conn
    end
  end
end
