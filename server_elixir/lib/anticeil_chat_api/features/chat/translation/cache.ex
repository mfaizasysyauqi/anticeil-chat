defmodule AnticeilChatApi.Features.Chat.Translation.Cache do
  alias AnticeilChatApi.Core.{Hash, Kv}
  alias AnticeilChatApi.Features.Chat.Translation.{Constants, MemoryCache}

  @supported_langs ["id", "en", "ja", "ko", "zh", "es", "fr", "de", "ar"]

  def supported_translate_langs, do: @supported_langs

  def normalize_text_for_hash(text) do
    text
    |> to_string()
    |> String.trim()
    |> String.replace(~r/\s+/, " ")
  end

  def is_trivially_untranslatable(text) do
    trimmed = normalize_text_for_hash(text)

    cond do
      trimmed == "" or String.length(trimmed) < 2 -> true
      Regex.match?(~r/^(https?:\/\/\S+|www\.\S+)$/i, trimmed) -> true
      Regex.match?(~r/^(<@[!&]?\d+>\s*)+$/, trimmed) -> true
      Regex.match?(~r/^[\p{P}\p{S}\d\s]+$/u, trimmed) -> true
      Regex.match?(~r/^```[\s\S]*```$/, trimmed) -> true
      true -> false
    end
  end

  def normalize_target_language(raw) do
    cleaned =
      (raw || "id")
      |> to_string()
      |> String.downcase()
      |> String.trim()
      |> String.slice(0, 5)

    cond do
      String.starts_with?(cleaned, "en") -> "en"
      String.starts_with?(cleaned, "ja") -> "ja"
      String.starts_with?(cleaned, "ko") -> "ko"
      String.starts_with?(cleaned, "zh") -> "zh"
      String.starts_with?(cleaned, "es") -> "es"
      String.starts_with?(cleaned, "fr") -> "fr"
      String.starts_with?(cleaned, "de") -> "de"
      String.starts_with?(cleaned, "ar") -> "ar"
      true -> "id"
    end
  end

  def compute_translation_hash(text, target_lang) do
    Hash.sha256_hex("#{target_lang}::#{normalize_text_for_hash(text)}")
  end

  def read_persistent_colony_cache(hash) do
    case MemoryCache.get(hash) do
      nil ->
        case Kv.get("chat_tr_#{hash}", nil) do
          %{} = stored ->
            if is_binary(stored["translatedText"]) do
              MemoryCache.put(hash, stored, Constants.memory_cache_limit())
              stored
            else
              nil
            end

          _ ->
            nil
        end

      mem ->
        mem
    end
  end

  def write_persistent_colony_cache(hash, entry) do
    MemoryCache.put(hash, entry, Constants.memory_cache_limit())
    Kv.set("chat_tr_#{hash}", entry)
    :ok
  end

  def with_translate_quota_lock(user_id, fun) do
    :global.trans({{:translate_quota, user_id}, self()}, fun)
  end
end
