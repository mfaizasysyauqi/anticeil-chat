defmodule Anticeil.Core.Json do
  def normalize(%DateTime{} = value), do: Anticeil.Core.Time.to_js_iso(value)
  def normalize(%NaiveDateTime{} = value), do: Anticeil.Core.Time.to_js_iso(value)
  def normalize(%Date{} = value), do: Date.to_iso8601(value)
  def normalize(%Time{} = value), do: Time.to_iso8601(value)
  def normalize(%Decimal{} = value), do: Decimal.to_string(value)
  def normalize(%{} = value), do: Map.new(value, fn {key, val} -> {key, normalize(val)} end)
  def normalize(value) when is_list(value), do: Enum.map(value, &normalize/1)
  def normalize(value), do: value

  def decode_map(value, fallback \\ %{})

  def decode_map(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} when is_map(decoded) -> decoded
      {:ok, decoded} when is_binary(decoded) -> decode_map(decoded, fallback)
      _ -> fallback
    end
  end

  def decode_map(value, _fallback) when is_map(value), do: value
  def decode_map(_, fallback), do: fallback
end
