defmodule Anticeil.Features.Chat.Domain.UseCases.ComputeTranslationHash do
  @moduledoc "Hash konten terjemahan: sha256 dari `lang::teks-ternormalisasi`."

  alias Anticeil.Core.Hash
  alias Anticeil.Features.Chat.Domain.UseCases.NormalizeTextForHash

  @spec execute(String.t(), String.t()) :: String.t()
  def execute(text, target_lang) do
    Hash.sha256_hex("#{target_lang}::#{NormalizeTextForHash.execute(text)}")
  end
end
