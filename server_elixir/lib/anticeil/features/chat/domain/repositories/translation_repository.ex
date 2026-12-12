defmodule Anticeil.Features.Chat.Domain.Repositories.TranslationRepository do
  @moduledoc "Kontrak akses data/cache/kuota untuk fitur terjemahan chat."

  @callback read_cached_translation(hash :: String.t()) :: {:ok, map() | nil} | {:error, term()}

  @callback write_cached_translation(hash :: String.t(), entry :: map()) :: :ok | {:error, term()}

  @callback read_quota(user_id :: String.t(), today_key :: String.t()) :: non_neg_integer()

  @callback write_quota(user_id :: String.t(), today_key :: String.t(), used :: non_neg_integer()) ::
              :ok

  @callback with_quota_lock(user_id :: String.t(), (-> result)) :: result when result: term()

  @callback get_effective_plan(user_id :: String.t()) :: String.t()

  @callback get_colony_boost_tier(colony_id :: String.t()) :: non_neg_integer()

  @callback get_auto_translate_channels(colony_id :: String.t()) :: [String.t()]

  @callback translate_batch(items :: list(), target_lang :: String.t()) ::
              %{results: map(), provider: String.t()}

  @callback read_cached_translation_value(hash :: String.t()) :: map() | nil
end
