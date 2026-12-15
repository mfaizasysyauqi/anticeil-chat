defmodule Anticeil.Features.Connectors.Presentation.Controllers.McpServersController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Community.Data.Engine.McpServers

  def index(conn, _params) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      json(conn, %{success: true, servers: McpServers.list(user_id)})
    else
      {:error, conn} -> conn
    end
  end

  def create(conn, body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case McpServers.create(user_id, body) do
        {:ok, server} ->
          json(conn, %{success: true, server: server})

        {:error, message} ->
          conn
          |> put_status(400)
          |> json(%{success: false, message: to_string(message)})
      end
    else
      {:error, conn} -> conn
    end
  end

  def test(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case McpServers.test(user_id, id) do
        {:ok, server} ->
          json(conn, %{success: true, server: server})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Server MCP tidak ditemukan."})

        {:error, message} ->
          conn
          |> put_status(400)
          |> json(%{success: false, message: "Gagal terhubung: #{message}"})
      end
    else
      {:error, conn} -> conn
    end
  end

  def delete(conn, %{"id" => id}) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      McpServers.delete(user_id, id)
      json(conn, %{success: true})
    else
      {:error, conn} -> conn
    end
  end

  def call_tool(conn, %{"id" => id} = body) do
    with {:ok, user_id, conn} <- require_auth_user_id(conn) do
      case McpServers.call_tool(user_id, id, body["tool"], body["arguments"]) do
        {:ok, result} ->
          json(conn, %{success: true, result: result})

        {:error, :not_found} ->
          conn
          |> put_status(404)
          |> json(%{success: false, message: "Server MCP tidak ditemukan."})

        {:error, message} ->
          conn |> put_status(502) |> json(%{success: false, message: to_string(message)})
      end
    else
      {:error, conn} -> conn
    end
  end
end
