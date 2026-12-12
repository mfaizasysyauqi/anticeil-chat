defmodule Anticeil.Features.Community.Engine.EmojisStickers.Support do
  def authorize_hub_or_auth(caller_id, nil) do
    if caller_id in [nil, ""], do: {:error, 401, %{error: "UNAUTHORIZED"}}, else: :ok
  end

  def authorize_hub_or_auth(caller_id, hub_id) do
    case Anticeil.Features.Community.Moderation.Permissions.assert_colony_moderation_permission(
           hub_id,
           caller_id,
           "manage_colony"
         ) do
      {:ok, _} -> :ok
      {:error, error} -> {:error, error.status, %{error: error.error, message: error.message}}
    end
  end

  def to_number(value) when is_number(value), do: value

  def to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> nil
    end
  end

  def to_number(_), do: nil

  def to_float(value, default) do
    case to_number(value) do
      nil -> default
      number -> number
    end
  end

  def parse_json(nil, fallback), do: fallback

  def parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  def parse_json(value, _fallback), do: value

  def random_suffix do
    :crypto.strong_rand_bytes(2) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
