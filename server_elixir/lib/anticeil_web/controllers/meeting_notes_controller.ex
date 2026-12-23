defmodule AnticeilWeb.MeetingNotesController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Notetaker.Data.MeetingNotes
  alias Anticeil.Features.Notetaker.Data.NoteComments
  alias Anticeil.Realtime.Broadcast

  def index(conn, _params) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      json(conn, %{success: true, notes: MeetingNotes.list(user_id)})
    else
      {:error, conn} -> conn
    end
  end

  def upsert(conn, body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case MeetingNotes.upsert(user_id, body) do
        {:ok, note} ->
          json(conn, %{success: true, note: note})

        {:error, {:conflict, note}} ->
          conn
          |> put_status(409)
          |> json(%{
            success: false,
            conflict: true,
            message: "Catatan sudah diubah di perangkat lain.",
            note: note
          })

        {:error, {:forbidden, _note}} ->
          conn
          |> put_status(403)
          |> json(%{
            success: false,
            message: "Kamu hanya punya akses lihat untuk catatan ini."
          })

        {:error, message} ->
          conn
          |> put_status(400)
          |> json(%{success: false, message: to_string(message)})
      end
    else
      {:error, conn} -> conn
    end
  end

  def show(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case MeetingNotes.get(user_id, id) do
        nil ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Catatan meeting tidak ditemukan."})

        note ->
          json(conn, %{success: true, note: note})
      end
    else
      {:error, conn} -> conn
    end
  end

  def delete(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case MeetingNotes.delete(user_id, id) do
        :ok ->
          json(conn, %{success: true})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Catatan meeting tidak ditemukan."})
      end
    else
      {:error, conn} -> conn
    end
  end

  def comments(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      if MeetingNotes.get(user_id, id) do
        json(conn, %{success: true, comments: NoteComments.list(id)})
      else
        not_found(conn)
      end
    else
      {:error, conn} -> conn
    end
  end

  def add_comment(conn, %{"id" => id} = body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      if MeetingNotes.can_comment?(user_id, id) do
        case NoteComments.create(user_id, id, body) do
          {:ok, comment} ->
            notify_comment_mentions(user_id, MeetingNotes.get(user_id, id), comment)
            Broadcast.broadcast("note:#{id}", "NOTE_COMMENTS_UPDATED", %{"noteId" => id})
            json(conn, %{success: true, comment: comment})

          {:error, message} ->
            conn
            |> put_status(400)
            |> json(%{success: false, message: to_string(message)})
        end
      else
        not_found(conn)
      end
    else
      {:error, conn} -> conn
    end
  end

  def update_comment(conn, %{"commentId" => comment_id, "id" => id} = body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case NoteComments.update(user_id, comment_id, body) do
        {:ok, comment} ->
          Broadcast.broadcast("note:#{id}", "NOTE_COMMENTS_UPDATED", %{"noteId" => id})
          json(conn, %{success: true, comment: comment})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Komentar tidak ditemukan."})

        {:error, message} ->
          conn
          |> put_status(400)
          |> json(%{success: false, message: to_string(message)})
      end
    else
      {:error, conn} -> conn
    end
  end

  def delete_comment(conn, %{"commentId" => comment_id, "id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case NoteComments.delete(user_id, comment_id) do
        :ok ->
          Broadcast.broadcast("note:#{id}", "NOTE_COMMENTS_UPDATED", %{"noteId" => id})
          json(conn, %{success: true})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Komentar tidak ditemukan."})
      end
    else
      {:error, conn} -> conn
    end
  end

  def shares(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case MeetingNotes.list_shares(user_id, id) do
        {:ok, shares} -> json(conn, %{success: true, shares: shares})
        {:error, :not_found} -> not_found(conn)
      end
    else
      {:error, conn} -> conn
    end
  end

  def share(conn, %{"id" => id} = body) do
    colony_id = body["colonyId"] |> to_string() |> String.trim()

    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      if colony_id == "" do
        conn
        |> put_status(400)
        |> json(%{success: false, message: "colonyId wajib diisi."})
      else
        case MeetingNotes.share(user_id, id, colony_id, body["role"]) do
          {:ok, :shared} -> json(conn, %{success: true})
          {:error, :not_found} -> not_found(conn)
        end
      end
    else
      {:error, conn} -> conn
    end
  end

  def unshare(conn, %{"id" => id, "colonyId" => colony_id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case MeetingNotes.unshare(user_id, id, colony_id) do
        {:ok, :unshared} -> json(conn, %{success: true})
        {:error, :not_found} -> not_found(conn)
      end
    else
      {:error, conn} -> conn
    end
  end

  defp not_found(conn) do
    conn
    |> put_status(404)
    |> json(%{success: false, message: "Catatan meeting tidak ditemukan."})
  end

  defp notify_comment_mentions(commenter_id, note, comment) when is_map(note) do
    content = to_string(comment["content"] || "")

    mentioned_ids =
      Regex.scan(~r/@([A-Za-z0-9_.-]{1,32})/, content)
      |> Enum.map(fn [_, handle] -> handle end)
      |> Enum.uniq()
      |> Enum.flat_map(fn handle ->
        case Anticeil.Features.Community.Engine.Social.find_db_user(handle) do
          %{"id" => id} -> [id]
          _ -> []
        end
      end)
      |> Enum.reject(&(&1 == commenter_id))
      |> Enum.filter(&(MeetingNotes.get(&1, note["id"]) != nil))

    if mentioned_ids != [] do
      actor = Anticeil.Features.Community.Engine.Users.get_profile(commenter_id)
      actor_label = actor["username"] || actor["name"] || "Seseorang"

      Anticeil.Features.Community.Notifications.Dispatch.dispatch_user_notifications(%{
        recipientIds: mentioned_ids,
        actorId: commenter_id,
        actorName: actor["name"] || "Anggota",
        actorUsername: actor["username"],
        actorAvatar: actor["avatar"],
        type: "mention",
        title: "@#{actor_label} menyebut Anda di catatan \"#{note["title"]}\"",
        summary: String.slice(content, 0, 300),
        channelId: nil,
        colonyId: nil
      })
    end

    :ok
  end

  defp notify_comment_mentions(_commenter_id, _note, _comment), do: :ok
end
