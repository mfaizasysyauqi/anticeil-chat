defmodule AnticeilChatApi.Features.Chat.Translation.Translate do
  alias AnticeilChatApi.Config.Env
  alias AnticeilChatApi.Core.Kv

  alias AnticeilChatApi.Features.Chat.Translation.{
    Cache,
    Colony,
    Constants,
    EntitlementError,
    Status
  }

  def translate_chat_messages(params) do
    user_id = params.userId
    target_lang = Cache.normalize_target_language(params[:targetLang])
    scope = params[:scope] || "colony"
    mode = params[:mode] || "manual"
    plan = Status.safe_plan(user_id)
    is_paid = plan != "free"

    enforce_auto_entitlements(%{params | scope: scope, mode: mode}, plan, is_paid)

    should_persist_server_cache = scope == "colony" and params[:isE2ee] != true
    bounded_items = Enum.take(params[:items] || [], Constants.max_batch_size())

    {outputs, pending_unique} =
      collect_items(bounded_items, target_lang, should_persist_server_cache)

    miss_count = map_size(pending_unique)
    today_key = Date.utc_today() |> Date.to_iso8601()

    used_after =
      if miss_count > 0 and mode == "manual" and not is_paid do
        Cache.with_translate_quota_lock(user_id, fn ->
          prev_used = read_used(user_id, today_key)
          limit = Constants.free_daily_manual_translate_limit()

          if prev_used + miss_count > limit do
            raise EntitlementError,
              status_code: 402,
              code: "TRANSLATION_LIMIT_REACHED",
              message:
                "Batas #{limit} terjemahan gratis harian Anda telah habis. Upgrade ke Pollen, Nectar, atau Royal untuk terjemahan tanpa batas.",
              details: %{
                "plan" => plan,
                "usedToday" => prev_used,
                "limit" => limit,
                "remaining" => max(0, limit - prev_used)
              }
          end

          next_used = prev_used + miss_count
          Kv.set("chat_tr_quota_#{user_id}", %{"dateKey" => today_key, "used" => next_used})
          next_used
        end)
      else
        read_used(user_id, today_key)
      end

    miss_array =
      pending_unique
      |> Enum.map(fn {hash, text} -> %{key: hash, text: text} end)

    batch_res = translate_batch_with_groq(miss_array, target_lang)

    if should_persist_server_cache and batch_res.provider == "groq" do
      Enum.each(miss_array, fn item ->
        case batch_res.results[item.key] do
          %{translatedText: text} when is_binary(text) and text != "" ->
            Cache.write_persistent_colony_cache(item.key, %{
              "translatedText" => text,
              "detectedLang" => batch_res.results[item.key].detectedLang || "unknown",
              "cachedAt" => System.system_time(:millisecond)
            })

          _ ->
            :ok
        end
      end)
    end

    outputs = fill_outputs(bounded_items, outputs, batch_res, target_lang)

    translations =
      bounded_items
      |> Enum.map(fn item -> outputs[String.trim(to_string(item["id"] || ""))] end)
      |> Enum.reject(&is_nil/1)

    %{
      targetLang: target_lang,
      translations: translations,
      quota: %{
        plan: plan,
        usedToday: used_after,
        limit: if(is_paid, do: nil, else: Constants.free_daily_manual_translate_limit()),
        remaining:
          if(is_paid,
            do: nil,
            else: max(0, Constants.free_daily_manual_translate_limit() - used_after)
          )
      }
    }
  end

  defp enforce_auto_entitlements(%{mode: "auto", scope: scope} = params, plan, is_paid) do
    cond do
      scope in ["dm", "group_dm"] and not is_paid ->
        raise EntitlementError,
          status_code: 403,
          code: "AUTO_TRANSLATE_REQUIRES_POLLEN",
          message:
            "Auto-Translate penuh di DM & Group DM membutuhkan paket Pollen, Nectar, atau Royal.",
          details: %{"plan" => plan, "requiredPlan" => "pollen"}

      scope == "colony" ->
        colony_id = params[:colonyId]
        channel_id = params[:channelId]

        if colony_id in [nil, ""] or channel_id in [nil, ""] do
          raise EntitlementError,
            status_code: 400,
            code: "MISSING_COLONY_CONTEXT",
            message: "colonyId dan channelId wajib dikirim untuk Auto-Translate Colony."
        end

        colony_boost_tier = Colony.get_colony_boost_tier_safe(colony_id)

        if colony_boost_tier < 1 do
          raise EntitlementError,
            status_code: 403,
            code: "AUTO_TRANSLATE_REQUIRES_COLONY_BOOST",
            message:
              "Auto-Translate di channel Colony membutuhkan minimal Colony Boost Level 1 (2+ Boost).",
            details: %{
              "colonyId" => colony_id,
              "colonyBoostTier" => colony_boost_tier,
              "requiredBoostTier" => 1
            }
        end

        if colony_boost_tier == 1 do
          enabled_channels = Colony.get_colony_auto_translate_channels(colony_id)
          lv1_limit = Constants.colony_lv1_auto_translate_channels()

          if channel_id not in enabled_channels do
            slots_full = length(enabled_channels) >= lv1_limit

            raise EntitlementError,
              status_code: 403,
              code:
                if(slots_full,
                  do: "COLONY_AUTO_TRANSLATE_SLOTS_FULL",
                  else: "COLONY_CHANNEL_AUTO_TRANSLATE_NOT_ENABLED"
                ),
              message:
                if(slots_full,
                  do:
                    "Colony Boost Level 1 mendukung maksimal #{lv1_limit} channel Auto-Translate. Upgrade ke Level 2 (7+ Boost) untuk semua channel.",
                  else:
                    "Admin Colony perlu mengaktifkan Auto-Translate di channel ini terlebih dahulu (maks. 2 channel di Boost Level 1)."
                ),
              details: %{
                "colonyId" => colony_id,
                "colonyBoostTier" => colony_boost_tier,
                "enabledChannels" => enabled_channels,
                "maxChannels" => lv1_limit
              }
          end
        end

      true ->
        :ok
    end
  end

  defp enforce_auto_entitlements(_params, _plan, _is_paid), do: :ok

  defp collect_items(items, target_lang, should_persist) do
    Enum.reduce(items, {%{}, %{}}, fn item, {outputs, pending} ->
      id = item["id"] |> to_string() |> String.trim()
      raw_text = to_string(item["text"] || "")

      cond do
        id == "" ->
          {outputs, pending}

        Cache.is_trivially_untranslatable(raw_text) ->
          {Map.put(outputs, id, %{
             id: id,
             translatedText: raw_text,
             detectedLang: target_lang,
             sameLanguage: true,
             cached: false,
             skipped: true,
             provider: "skip"
           }), pending}

        true ->
          hash = Cache.compute_translation_hash(raw_text, target_lang)

          cached_entry =
            if should_persist do
              Cache.read_persistent_colony_cache(hash)
            end

          cond do
            cached_entry ->
              same = cached_entry["detectedLang"] == target_lang

              {Map.put(outputs, id, %{
                 id: id,
                 translatedText: cached_entry["translatedText"] || raw_text,
                 detectedLang: cached_entry["detectedLang"] || "unknown",
                 sameLanguage: same,
                 cached: true,
                 skipped: false,
                 provider: "cache"
               }), pending}

            Map.has_key?(pending, hash) ->
              {outputs, pending}

            true ->
              {outputs, Map.put(pending, hash, Cache.normalize_text_for_hash(raw_text))}
          end
      end
    end)
  end

  defp fill_outputs(items, outputs, batch_res, target_lang) do
    Enum.reduce(items, outputs, fn item, acc ->
      id = item["id"] |> to_string() |> String.trim()
      raw_text = to_string(item["text"] || "")

      if id == "" or Map.has_key?(acc, id) do
        acc
      else
        hash = Cache.compute_translation_hash(raw_text, target_lang)
        res_entry = batch_res.results[hash]
        detected_lang = (res_entry && res_entry.detectedLang) || "unknown"
        translated_text = ((res_entry && res_entry.translatedText) || raw_text) |> String.trim()

        same_language =
          detected_lang == target_lang or
            String.downcase(Cache.normalize_text_for_hash(translated_text)) ==
              String.downcase(Cache.normalize_text_for_hash(raw_text))

        Map.put(acc, id, %{
          id: id,
          translatedText: if(same_language, do: raw_text, else: translated_text),
          detectedLang: detected_lang,
          sameLanguage: same_language,
          cached: false,
          skipped: false,
          provider: batch_res.provider
        })
      end
    end)
  end

  defp translate_batch_with_groq(items, target_lang) do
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

  defp read_used(user_id, today_key) do
    saved = Kv.get("chat_tr_quota_#{user_id}", %{"dateKey" => today_key, "used" => 0})

    if is_map(saved) and saved["dateKey"] == today_key do
      to_int(saved["used"])
    else
      0
    end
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
