defmodule AnticeilChatApi.Features.Community.Shop.Fields do
  def get_item(item, key) when is_map(item) do
    cond do
      Map.has_key?(item, key) -> item[key]
      Map.has_key?(item, to_string(key)) -> item[to_string(key)]
      true -> nil
    end
  end

  def get_item(_, _), do: nil

  def to_number(value) when is_number(value), do: value
  def to_number(nil), do: 0

  def to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 0
    end
  end

  def to_number(_), do: 0

  def parse_json_value(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  def parse_json_value(value, fallback), do: value || fallback

  def random_suffix do
    :crypto.strong_rand_bytes(2) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end

  def non_zero(value, fallback) do
    number = to_number(value)
    if number > 0, do: number, else: fallback
  end
end
