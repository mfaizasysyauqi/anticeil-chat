defmodule Anticeil.Features.Chat.Data.Repositories.TranslationRepository do
  @behaviour Anticeil.Features.Chat.Domain.Repositories.TranslationRepository

  alias Anticeil.Core.Kv
  alias Anticeil.Features.Chat.Runtime.MemoryCache
  alias Anticeil.Features.Chat.Translation.Constants

  @impl true
  def read_cached_translation(hash) do
    case MemoryCache.get(hash) do
      nil ->
        case Kv.get("chat_tr_#{hash}", nil) do
          %{} = stored ->
            if is_binary(stored["translatedText"]) do
              MemoryCache.put(hash, stored, Constants.memory_cache_limit())
              {:ok, stored}
            else
              {:ok, nil}
            end

          _ ->
            {:ok, nil}
        end

      cached ->
        {:ok, cached}
    end
  rescue
    _ -> {:error, :cache_unavailable}
  end

  @impl true
  def write_cached_translation(hash, entry) do
    MemoryCache.put(hash, entry, Constants.memory_cache_limit())
    Kv.set("chat_tr_#{hash}", entry)
    :ok
  rescue
    _ -> {:error, :cache_unavailable}
  end

  @impl true
  def read_quota(user_id, today_key) do
    saved = Kv.get("chat_tr_quota_#{user_id}", %{"dateKey" => today_key, "used" => 0})

    if is_map(saved) and saved["dateKey"] == today_key do
      to_int(saved["used"])
    else
      0
    end
  end

  @impl true
  def write_quota(user_id, today_key, used) do
    Kv.set("chat_tr_quota_#{user_id}", %{"dateKey" => today_key, "used" => used})
    :ok
  end

  @impl true
  def with_quota_lock(user_id, fun) do
    :global.trans({{:translate_quota, user_id}, self()}, fun)
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_int(_), do: 0
end
