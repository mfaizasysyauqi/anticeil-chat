defmodule Anticeil.Features.Chat.Translation.Cache do
  @moduledoc """
  Facade kompatibilitas untuk cache terjemahan. Logika murni berada di
  `domain/usecases`, akses data di `data/repositories`, dan state memory di
  `runtime/memory_cache`.
  """

  alias Anticeil.Features.Chat.Data.Repositories.TranslationRepository
  alias Anticeil.Features.Chat.Domain.Entities.Translation

  alias Anticeil.Features.Chat.Domain.UseCases.{
    ComputeTranslationHash,
    IsTriviallyUntranslatable,
    NormalizeTargetLanguage,
    NormalizeTextForHash
  }

  def supported_translate_langs, do: Translation.supported_langs()

  def normalize_text_for_hash(text), do: NormalizeTextForHash.execute(text)

  def is_trivially_untranslatable(text), do: IsTriviallyUntranslatable.execute(text)

  def normalize_target_language(raw), do: NormalizeTargetLanguage.execute(raw)

  def compute_translation_hash(text, target_lang),
    do: ComputeTranslationHash.execute(text, target_lang)

  def read_persistent_colony_cache(hash) do
    case TranslationRepository.read_cached_translation(hash) do
      {:ok, value} -> value
      _ -> nil
    end
  end

  def write_persistent_colony_cache(hash, entry) do
    TranslationRepository.write_cached_translation(hash, entry)
  end

  def with_translate_quota_lock(user_id, fun) do
    TranslationRepository.with_quota_lock(user_id, fun)
  end
end
