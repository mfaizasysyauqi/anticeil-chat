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
    context = %{
      items: items,
      targetLang: target_lang,
      targetLangName: Constants.lang_name_map()[target_lang]
    }

    if items == [] do
      fallback_batch(items)
    else
      translate_with_groq(context) || translate_with_omniroute(context) || fallback_batch(items)
    end
  end

  defp translate_with_groq(context) do
    groq_key = Env.groq_api_key()

    if groq_key == "" do
      nil
    else
      Enum.find_value(["llama-3.1-8b-instant", "llama-3.3-70b-versatile"], fn model_id ->
        case call_chat_completion(%{
               context: context,
               url: "https://api.groq.com/openai/v1/chat/completions",
               apiKey: groq_key,
               model: model_id,
               timeoutMs: 7_500
             }) do
          %{} = mapped when map_size(mapped) > 0 -> %{results: mapped, provider: "groq"}
          _ -> nil
        end
      end)
    end
  end

  defp translate_with_omniroute(context) do
    api_key = Env.omniroute_api_key()

    if api_key == "" do
      nil
    else
      case call_chat_completion(%{
             context: context,
             url: "#{Env.omniroute_base_url()}/chat/completions",
             apiKey: api_key,
             model: Env.omniroute_text_model(),
             timeoutMs: 15_000
           }) do
        %{} = mapped when map_size(mapped) > 0 -> %{results: mapped, provider: "omniroute"}
        _ -> nil
      end
    end
  end

  defp call_chat_completion(params) do
    body = %{
      model: params.model,
      temperature: 0.15,
      max_tokens: min(2048, length(params.context.items) * 220),
      response_format: %{type: "json_object"},
      messages: translation_messages(params.context)
    }

    case Req.post(params.url,
           json: body,
           headers: [{"authorization", "Bearer #{params.apiKey}"}],
           receive_timeout: params.timeoutMs,
           retry: false
         ) do
      {:ok, %{status: status, body: data}} when status < 400 and is_map(data) ->
        data
        |> get_in(["choices", Access.at(0), "message", "content"])
        |> parse_translation_items()

      _ ->
        nil
    end
  rescue
    _ -> nil
  end

  defp translation_messages(%{
         items: items,
         targetLang: target_lang,
         targetLangName: target_lang_name
       }) do
    [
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
  end

  defp parse_translation_items(content) do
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
  end

  defp fallback_batch(items) do
    %{
      results:
        Map.new(items, fn it ->
          {it.key, %{translatedText: it.text, detectedLang: "unknown"}}
        end),
      provider: "fallback"
    }
  end
end
