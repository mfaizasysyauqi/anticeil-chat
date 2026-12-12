defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityMessages.Support do
  alias Anticeil.Features.Community.Moderation.Permissions
  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]
  import AnticeilWeb.Helpers

  def with_permission(conn, hub_id, permission, opts, fun) do
    caller_id = principal_user_id(conn.assigns[:principal])

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, permission,
           require_2fa_check: Keyword.fetch!(opts, :require_2fa)
         ) do
      {:error, error} ->
        conn |> put_status(error.status) |> json(%{error: error.error, message: error.message})

      {:ok, %{callerId: caller_id}} ->
        fun.(caller_id, conn)
    end
  end

  def get_field(map, key) when is_map(map) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> nil
    end
  end

  def get_field(_, _), do: nil

  def to_string_or_empty(nil), do: ""
  def to_string_or_empty(value), do: to_string(value)

  def random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
