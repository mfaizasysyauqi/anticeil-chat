defmodule AnticeilWeb.ApiKeysController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Auth.Data.ApiKeys

  def index(conn, _params) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      json(conn, %{success: true, keys: ApiKeys.list(user_id)})
    else
      {:error, conn} -> conn
    end
  end

  def create(conn, body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case ApiKeys.create(user_id, body) do
        {:ok, key} ->
          json(conn, %{success: true, key: key})

        {:error, message} ->
          conn
          |> put_status(400)
          |> json(%{success: false, message: to_string(message)})
      end
    else
      {:error, conn} -> conn
    end
  end

  def revoke(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case ApiKeys.revoke(user_id, id) do
        :ok ->
          json(conn, %{success: true})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "API key tidak ditemukan."})
      end
    else
      {:error, conn} -> conn
    end
  end
end
