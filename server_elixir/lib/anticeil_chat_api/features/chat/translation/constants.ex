defmodule AnticeilChatApi.Features.Chat.Translation.Constants do
  @lang_name_map %{
    "id" => "Indonesian",
    "en" => "English",
    "ja" => "Japanese",
    "ko" => "Korean",
    "zh" => "Simplified Chinese",
    "es" => "Spanish",
    "fr" => "French",
    "de" => "German",
    "ar" => "Arabic"
  }

  def free_daily_manual_translate_limit, do: 20
  def colony_lv1_auto_translate_channels, do: 2
  def max_batch_size, do: 12
  def max_item_chars, do: 1200
  def memory_cache_limit, do: 5000
  def lang_name_map, do: @lang_name_map
end
