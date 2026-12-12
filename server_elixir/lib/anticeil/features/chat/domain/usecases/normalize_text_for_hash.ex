defmodule Anticeil.Features.Chat.Domain.UseCases.NormalizeTextForHash do
  @moduledoc "Menormalkan teks sebelum hashing: trim dan kolaps whitespace."

  @spec execute(String.t() | nil) :: String.t()
  def execute(text) do
    text
    |> to_string()
    |> String.trim()
    |> String.replace(~r/\s+/, " ")
  end
end
