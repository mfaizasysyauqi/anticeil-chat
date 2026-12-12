defmodule Anticeil.Features.Billing.Presentation.Actions.Support do
  import AnticeilWeb.Helpers

  def with_authed(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end

  def random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end

  def to_int(value, default) do
    case value do
      nil ->
        default

      int when is_integer(int) ->
        int

      float when is_float(float) ->
        trunc(float)

      binary when is_binary(binary) ->
        case Integer.parse(binary) do
          {int, _} -> int
          :error -> default
        end

      _ ->
        default
    end
  end
end
