defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityChannels.Support do
  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]
  import AnticeilWeb.Helpers
  alias Anticeil.Features.Community.Moderation.Messages
  alias Anticeil.Features.Community.Moderation.Permissions

  def with_colony_manager(conn, colony_id, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, caller_id, conn} ->
        case Permissions.assert_colony_moderation_permission(
               colony_id,
               caller_id,
               "manage_colony"
             ) do
          {:error, error} ->
            conn
            |> put_status(error.status)
            |> json(%{error: error.error, message: error.message})

          {:ok, _} ->
            fun.(caller_id, conn)
        end
    end
  end

  def with_user(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end

  def with_channel_user(conn, channel_id, fun) do
    with_user(conn, fn user_id, conn ->
      access = Messages.verify_channel_access(user_id, channel_id)

      if access.ok do
        fun.(user_id, conn, access)
      else
        conn
        |> put_status(access[:status] || 403)
        |> json(%{error: access[:error], message: access[:message]})
      end
    end)
  end

  def to_number(value) when is_number(value), do: value

  def to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 7
    end
  end

  def to_number(_), do: 7
end
