defmodule Anticeil.Features.Chat.Domain.Repositories.TranslationRepository do
  @moduledoc "Kontrak akses data/cache/kuota untuk fitur terjemahan chat."

  @callback read_cached_translation(hash :: String.t()) :: {:ok, map() | nil} | {:error, term()}

  @callback write_cached_translation(hash :: String.t(), entry :: map()) :: :ok | {:error, term()}

  @callback read_quota(user_id :: String.t(), today_key :: String.t()) :: non_neg_integer()

  @callback write_quota(user_id :: String.t(), today_key :: String.t(), used :: non_neg_integer()) ::
              :ok

  @callback with_quota_lock(user_id :: String.t(), (-> result)) :: result when result: term()
end
