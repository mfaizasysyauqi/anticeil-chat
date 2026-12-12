defmodule Anticeil.Features.Copilot.Presentation.Actions.Support do
  import AnticeilWeb.Helpers

  def with_user(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end

  def atomize(body) do
    %{
      fileName: body["fileName"],
      mimeType: body["mimeType"],
      fileBase64: body["fileBase64"],
      rawText: body["rawText"],
      roleHint: body["roleHint"]
    }
  end

  def list_field(value, _prev, limit) when is_list(value) do
    value |> Enum.map(&to_string/1) |> Enum.take(limit)
  end

  def list_field(_, prev, _limit), do: prev

  def to_number(value, _default) when is_number(value), do: value

  def to_number(value, default) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> default
    end
  end

  def to_number(_, default), do: default

  def random_hex(bytes), do: :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)
end
