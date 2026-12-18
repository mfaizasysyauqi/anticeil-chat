defmodule Anticeil.Core.DisplayName do
  @max_length 64

  def max_length, do: @max_length

  def normalize(raw) do
    raw
    |> to_string()
    |> String.trim()
    |> String.replace(~r/\s+/, " ")
  end

  def clamp(raw) do
    raw
    |> normalize()
    |> String.slice(0, @max_length)
    |> String.trim()
  end
end
