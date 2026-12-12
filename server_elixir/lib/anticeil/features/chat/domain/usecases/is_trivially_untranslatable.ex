defmodule Anticeil.Features.Chat.Domain.UseCases.IsTriviallyUntranslatable do
  @moduledoc "Mendeteksi teks yang tidak perlu diterjemahkan (URL, mention, simbol, kode)."

  alias Anticeil.Features.Chat.Domain.UseCases.NormalizeTextForHash

  @spec execute(String.t() | nil) :: boolean()
  def execute(text) do
    trimmed = NormalizeTextForHash.execute(text)

    cond do
      trimmed == "" or String.length(trimmed) < 2 -> true
      Regex.match?(~r/^(https?:\/\/\S+|www\.\S+)$/i, trimmed) -> true
      Regex.match?(~r/^(<@[!&]?\d+>\s*)+$/, trimmed) -> true
      Regex.match?(~r/^[\p{P}\p{S}\d\s]+$/u, trimmed) -> true
      Regex.match?(~r/^```[\s\S]*```$/, trimmed) -> true
      true -> false
    end
  end
end
