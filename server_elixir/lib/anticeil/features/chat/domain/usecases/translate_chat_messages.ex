defmodule Anticeil.Features.Chat.Domain.UseCases.TranslateChatMessages do
  alias Anticeil.Features.Chat.Data.Repositories.TranslationRepository

  alias Anticeil.Features.Chat.Domain.UseCases.{
    ComputeTranslationHash,
    IsTriviallyUntranslatable,
    NormalizeTargetLanguage,
    NormalizeTextForHash
  }

  alias Anticeil.Features.Chat.Translation.{Constants, EntitlementError}

  def translate_chat_messages(params) do
    user_id = params.userId
    target_lang = NormalizeTargetLanguage.execute(params[:targetLang])
    scope = params[:scope] || "colony"
    mode = params[:mode] || "manual"
    plan = TranslationRepository.get_effective_plan(user_id)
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
        TranslationRepository.with_quota_lock(user_id, fn ->
          prev_used = TranslationRepository.read_quota(user_id, today_key)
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
          TranslationRepository.write_quota(user_id, today_key, next_used)
          next_used
        end)
      else
        TranslationRepository.read_quota(user_id, today_key)
      end

    miss_array =
      pending_unique
      |> Enum.map(fn {hash, text} -> %{key: hash, text: text} end)

    batch_res = TranslationRepository.translate_batch(miss_array, target_lang)

    if should_persist_server_cache and batch_res.provider in ["groq", "omniroute", "google"] do
      Enum.each(miss_array, fn item ->
        case batch_res.results[item.key] do
          %{translatedText: text} when is_binary(text) and text != "" ->
            TranslationRepository.write_cached_translation(item.key, %{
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

        colony_boost_tier = TranslationRepository.get_colony_boost_tier(colony_id)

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
          enabled_channels = TranslationRepository.get_auto_translate_channels(colony_id)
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

        IsTriviallyUntranslatable.execute(raw_text) ->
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
          hash = ComputeTranslationHash.execute(raw_text, target_lang)

          cached_entry =
            if should_persist do
              TranslationRepository.read_cached_translation_value(hash)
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
              {outputs, Map.put(pending, hash, NormalizeTextForHash.execute(raw_text))}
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
        hash = ComputeTranslationHash.execute(raw_text, target_lang)
        res_entry = batch_res.results[hash]
        detected_lang = (res_entry && res_entry.detectedLang) || "unknown"
        translated_text = ((res_entry && res_entry.translatedText) || raw_text) |> String.trim()

        same_language =
          detected_lang == target_lang or
            String.downcase(NormalizeTextForHash.execute(translated_text)) ==
              String.downcase(NormalizeTextForHash.execute(raw_text))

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
end
