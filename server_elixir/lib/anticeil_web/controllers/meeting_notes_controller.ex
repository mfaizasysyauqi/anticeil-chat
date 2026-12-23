defmodule AnticeilWeb.MeetingNotesController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Notetaker.Data.MeetingNotes
  alias Anticeil.Features.Notetaker.Data.NoteComments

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

  def delete_comment(conn, %{"commentId" => comment_id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case NoteComments.delete(user_id, comment_id) do
        :ok ->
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
end
