defmodule Anticeil.Features.Copilot.Ai.Support do
  def header_value(headers, key) do
    headers
    |> Enum.find(fn {name, _} -> String.downcase(to_string(name)) == key end)
    |> then(fn
      nil -> nil
      {_, value} -> value |> to_string() |> String.split(",") |> List.first() |> String.trim()
    end)
  end
end
