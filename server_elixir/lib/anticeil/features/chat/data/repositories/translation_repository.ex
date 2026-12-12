defmodule Anticeil.Features.Chat.Data.Repositories.TranslationRepository do
  @behaviour Anticeil.Features.Chat.Domain.Repositories.TranslationRepository

  alias Anticeil.Config.Env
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

  @impl true
  def get_effective_plan(user_id),
    do: Anticeil.Features.Billing.Plans.get_effective_user_plan(user_id)

  @impl true
  def get_colony_boost_tier(colony_id),
    do: Anticeil.Features.Chat.Translation.Colony.get_colony_boost_tier_safe(colony_id)

  @impl true
  def get_auto_translate_channels(colony_id),
    do: Anticeil.Features.Chat.Translation.Colony.get_colony_auto_translate_channels(colony_id)

  @impl true
  def read_cached_translation_value(hash) do
    case read_cached_translation(hash) do
      {:ok, value} -> value
      _ -> nil
    end
  end

  @impl true
  def translate_batch(items, target_lang) do
    groq_key = Env.groq_api_key()
    target_lang_name = Constants.lang_name_map()[target_lang]

    if groq_key == "" or items == [] do
      %{
        results:
          Map.new(items, fn it ->
            {it.key, %{translatedText: it.text, detectedLang: "unknown"}}
          end),
        provider: "fallback"
      }
    else
      Enum.find_value(["llama-3.1-8b-instant", "llama-3.3-70b-versatile"], fn model_id ->
        case call_groq_model(groq_key, model_id, items, target_lang, target_lang_name) do
          %{} = mapped when map_size(mapped) > 0 -> %{results: mapped, provider: "groq"}
          _ -> nil
        end
      end) ||
        %{
          results:
            Map.new(items, fn it ->
              {it.key, %{translatedText: it.text, detectedLang: "unknown"}}
            end),
          provider: "fallback"
        }
    end
  end

  defp call_groq_model(groq_key, model_id, items, target_lang, target_lang_name) do
    body = %{
      model: model_id,
      temperature: 0.15,
      max_tokens: min(2048, length(items) * 220),
      response_format: %{type: "json_object"},
      messages: [
        %{
          role: "system",
          content:
            "You are a fast, accurate chat translator. Translate each message naturally into #{target_lang_name} (code \"#{target_lang}\"). Preserve @mentions, URLs, markdown formatting, emojis, and technical terms cleanly. If a message is already in #{target_lang_name}, return its exact text untouched and set detectedLang=\"#{target_lang}\". Return strict JSON ONLY in shape: {\"items\":[{\"key\":\"...\",\"detectedLang\":\"en|id|...\",\"translatedText\":\"...\"}]}"
        },
        %{
          role: "user",
          content:
            Jason.encode!(%{
              targetLang: target_lang,
              items:
                Enum.map(items, fn it ->
                  %{
                    key: it.key,
                    text: String.slice(to_string(it.text), 0, Constants.max_item_chars())
                  }
                end)
            })
        }
      ]
    }

    case Req.post("https://api.groq.com/openai/v1/chat/completions",
           json: body,
           headers: [{"authorization", "Bearer #{groq_key}"}],
           receive_timeout: 7_500,
           retry: false
         ) do
      {:ok, %{status: status, body: data}} when status < 400 and is_map(data) ->
        content =
          data["choices"]
          |> List.wrap()
          |> List.first()
          |> then(fn choice -> is_map(choice) and get_in(choice, ["message", "content"]) end)

        case Jason.decode(to_string(content || "{}")) do
          {:ok, %{"items" => rows}} when is_list(rows) ->
            rows
            |> Enum.reduce(%{}, fn row, acc ->
              if is_map(row) and row["key"] not in [nil, ""] do
                Map.put(acc, to_string(row["key"]), %{
                  translatedText: to_string(row["translatedText"] || "") |> String.trim(),
                  detectedLang:
                    to_string(row["detectedLang"] || "unknown")
                    |> String.downcase()
                    |> String.trim()
                    |> String.slice(0, 5)
                })
              else
                acc
              end
            end)

          _ ->
            nil
        end

      _ ->
        nil
    end
  rescue
    _ -> nil
  end
end
