defmodule AnticeilWeb.MeetingNotesController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Notetaker.Data.MeetingNotes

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
end
