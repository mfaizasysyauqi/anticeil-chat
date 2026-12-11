defmodule AnticeilChatApi.Core.Json do
  def normalize(%DateTime{} = value), do: AnticeilChatApi.Core.Time.to_js_iso(value)
  def normalize(%NaiveDateTime{} = value), do: AnticeilChatApi.Core.Time.to_js_iso(value)
  def normalize(%Date{} = value), do: Date.to_iso8601(value)
  def normalize(%Time{} = value), do: Time.to_iso8601(value)
  def normalize(%Decimal{} = value), do: Decimal.to_string(value)
  def normalize(%{} = value), do: Map.new(value, fn {key, val} -> {key, normalize(val)} end)
  def normalize(value) when is_list(value), do: Enum.map(value, &normalize/1)
  def normalize(value), do: value
end
