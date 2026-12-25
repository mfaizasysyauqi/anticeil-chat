defmodule AnticeilWeb.LiveLocationController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Location.Data.LiveLocations
  alias Anticeil.Realtime.Broadcast

  def index(conn, %{"channelId" => channel_id}) do
    with {:ok, _user_id, conn} <- require_auth_user_id(conn) do
      json(conn, %{success: true, shares: LiveLocations.list_for_channel(channel_id)})
    else
      {:error, conn} -> conn
    end
  end

  def start(conn, %{"channelId" => channel_id} = body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case LiveLocations.start(user_id, channel_id, body) do
        {:ok, share} ->
          Broadcast.emit_global("LIVE_LOCATION_UPDATED", share)
          json(conn, %{success: true, share: share})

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
      case LiveLocations.update(user_id, id, body) do
        {:ok, share} ->
          Broadcast.emit_global("LIVE_LOCATION_UPDATED", share)
          json(conn, %{success: true, share: share})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Lokasi tidak ditemukan."})

        {:error, message} ->
          conn
          |> put_status(400)
          |> json(%{success: false, message: to_string(message)})
      end
    else
      {:error, conn} -> conn
    end
  end

  def stop(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case LiveLocations.stop(user_id, id) do
        {:ok, share} ->
          Broadcast.emit_global("LIVE_LOCATION_STOPPED", share)
          json(conn, %{success: true, share: share})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Lokasi tidak ditemukan."})
      end
    else
      {:error, conn} -> conn
    end
  end
end
