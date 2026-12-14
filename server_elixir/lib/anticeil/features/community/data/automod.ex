defmodule Anticeil.Features.Community.Automod do
  alias Anticeil.Core.{Kv, Time}
  alias Anticeil.Core.Events.EventBus
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Features.Community.Runtime.AutomodState, as: State
  alias Anticeil.Features.Community.Moderation.{Members, Safety}
  alias Anticeil.Features.Users.Permissions.Policy.Content

  @flagged_abuse_words [
    "scam",
    "phishing",
    "carding",
    "slot gacor",
    "judol",
    "judi online",
    "hack akun",
    "kirim saldo",
    "cheat gratis",
    "token grabber"
  ]

  @severe_profanity_words [
    "anjing",
    "bangsat",
    "babi",
    "kontol",
    "memek",
    "ngentot",
    "fuck",
    "bitch",
    "asshole",
    "kys"
  ]

  @severe_profanity_matchers Enum.map(@severe_profanity_words, fn word ->
                               {word, Regex.compile!("\\b#{Regex.escape(word)}\\b", "i")}
                             end)

  @known_spam_patterns [
    ~r/free[-.\s]?nitro/i,
    ~r/discord[-.\s]?(?:nitro|gift|app\.ru)/i,
    ~r/steamcommun[il]ty/i,
    ~r/airdrop[-.\s]?claim/i,
    ~r/wallet[-.\s]?connect[-.\s]?claim/i,
    ~r/grabify\.link/i,
    ~r/iplogger\.org/i,
    ~r/@everyone\s+.*(?:http|free|claim|airdrop)/i
  ]

  @explicit_url_or_name_pattern ~r/(nsfw|porn|xxx|hentai|nude|gore|explicit|bokep|sexvideo)/i

  def evaluate_colony_safety_content(hub_id, params) do
    %{hubRow: hub_row, safety: saved_safety} =
      Safety.load_colony_safety_context(hub_id, params[:channelId])

    safety =
      if params[:draftSafety],
        do: Safety.normalize_safety_settings(params.draftSafety),
        else: saved_safety

    effective_hub_id = hub_id || params[:hubId]
    sender_id = params[:senderId] |> to_string() |> String.trim()
    sender_name = to_string(params[:senderName] || "Anggota")
    sender_role = params[:senderRole] |> to_string() |> String.downcase()

    is_privileged = sender_role in ["owner", "admin"]
    is_moderator_or_higher = is_privileged or sender_role == "moderator"
    content_str = to_string(params[:content] || "")
    lower_content = String.downcase(content_str)
    attachments = if is_list(params[:attachments]), do: params[:attachments], else: []
    dry_run = params[:dryRun] == true

    timeout_block =
      if not dry_run and effective_hub_id not in [nil, ""] and
           sender_id not in ["", "default-user", "system"] do
        case Members.get_active_member_timeout(effective_hub_id, sender_id) do
          nil ->
            nil

          timeout ->
            %{
              allowed: false,
              status: 403,
              error: "USER_TIMED_OUT",
              rule: "timeout",
              message:
                "Anda sedang dalam status timeout hingga #{format_id_datetime(timeout.until)}."
            }
        end
      end

    eval = %{
      hubId: effective_hub_id,
      channelId: params[:channelId],
      senderId: sender_id,
      senderName: sender_name,
      isPrivileged: is_privileged,
      isModeratorOrHigher: is_moderator_or_higher,
      contentStr: content_str,
      lowerContent: lower_content,
      atts: attachments,
      dryRun: dry_run,
      safety: safety,
      hubRow: hub_row
    }

    timeout_block || run_content_checks(eval) || run_rate_checks(eval) || %{allowed: true}
  end

  defp run_content_checks(e) do
    safety = e.safety

    everyone_block =
      if (safety.autoMod.blockEveryoneMentions or safety.permissions.restrictEveryoneMention) and
           not e.isPrivileged do
        cond do
          String.contains?(e.lowerContent, "@everyone") -> everyone_mention_block("@everyone", e)
          String.contains?(e.lowerContent, "@here") -> everyone_mention_block("@here", e)
          true -> nil
        end
      end

    everyone_block ||
      custom_blocklist_block(e) ||
      flagged_words_block(e) ||
      profanity_block(e) ||
      known_spam_block(e) ||
      invite_filter_block(e)
  end

  defp everyone_mention_block(keyword, e) do
    unless e.dryRun do
      emit_incident(e, "AUTOMOD_BLOCK", keyword, "restrictEveryoneMention")
    end

    %{
      allowed: false,
      status: 400,
      error: "AUTOMOD_EVERYONE_MENTION",
      rule: "blockEveryoneMentions",
      matchedKeyword: keyword,
      message:
        "Pesan diblokir oleh AutoMod: penyebutan @everyone/@here dibatasi untuk moderator dan admin."
    }
  end

  defp custom_blocklist_block(e) do
    blocklist = e.safety.autoMod.customBlocklist

    matched =
      if is_list(blocklist) and e.lowerContent != "" do
        Enum.find(blocklist, fn keyword ->
          is_binary(keyword) and keyword != "" and
            String.contains?(e.lowerContent, String.downcase(keyword))
        end)
      end

    if matched do
      unless e.dryRun do
        emit_incident(e, "AUTOMOD_BLOCK", matched, "customBlocklist")
      end

      %{
        allowed: false,
        status: 400,
        error: "AUTOMOD_CUSTOM_KEYWORD",
        rule: "customBlocklist",
        matchedKeyword: matched,
        message: "Pesan diblokir oleh AutoMod: mengandung frasa terlarang (\"#{matched}\")."
      }
    end
  end

  defp flagged_words_block(e) do
    if e.safety.autoMod.blockFlaggedWords and e.lowerContent != "" do
      matched = Enum.find(@flagged_abuse_words, &String.contains?(e.lowerContent, &1))

      if matched do
        unless e.dryRun do
          emit_incident(e, "AUTOMOD_BLOCK", matched, "blockFlaggedWords")
        end

        %{
          allowed: false,
          status: 400,
          error: "AUTOMOD_FLAGGED_WORD",
          rule: "blockFlaggedWords",
          matchedKeyword: matched,
          message:
            "Pesan diblokir oleh AutoMod: terdeteksi kata berisiko tinggi (\"#{matched}\")."
        }
      end
    end
  end

  defp profanity_block(e) do
    if e.safety.autoMod.blockSevereProfanity and e.lowerContent != "" do
      matched =
        Enum.find_value(@severe_profanity_matchers, fn {word, pattern} ->
          if Regex.match?(pattern, e.lowerContent) or
               (String.length(word) >= 5 and String.contains?(e.lowerContent, word)) do
            word
          end
        end)

      if matched do
        unless e.dryRun do
          emit_incident(e, "AUTOMOD_BLOCK", matched, "blockSevereProfanity")
        end

        %{
          allowed: false,
          status: 400,
          error: "AUTOMOD_PROFANITY",
          rule: "blockSevereProfanity",
          matchedKeyword: matched,
          message:
            "Pesan diblokir oleh AutoMod: mengandung kata-kata kasar atau ujaran terlarang."
        }
      end
    end
  end

  defp known_spam_block(e) do
    if e.safety.dmSpamProtection.blockKnownSpam and e.contentStr != "" do
      matched = Enum.find(@known_spam_patterns, &Regex.match?(&1, e.contentStr))

      if matched do
        unless e.dryRun do
          emit_incident(e, "AUTOMOD_BLOCK", "phishing-spam-link", "blockKnownSpam")
        end

        %{
          allowed: false,
          status: 400,
          error: "AUTOMOD_KNOWN_SPAM",
          rule: "blockKnownSpam",
          matchedKeyword: "phishing-spam-link",
          message:
            "Pesan diblokir oleh Proteksi Spam: terdeteksi pola tautan phishing atau penipuan."
        }
      end
    end
  end

  defp invite_filter_block(e) do
    if e.safety.dmSpamProtection.filterInvites and not e.isPrivileged and e.contentStr != "" do
      case Regex.run(
             ~r/(discord\.(?:gg|com\/invite)|t\.me\/joinchat|t\.me\/[a-zA-Z0-9_]+|anticeil\.com\/invite\/[a-zA-Z0-9_-]+)/i,
             e.contentStr
           ) do
        [matched | _] ->
          own_code =
            String.downcase(
              to_string((e.hubRow && (e.hubRow["invite_code"] || e.hubRow["inviteCode"])) || "")
            )

          vanity =
            String.downcase(
              to_string(
                (e.hubRow && (e.hubRow["custom_invite_vanity"] || e.hubRow["customInviteVanity"])) ||
                  ""
              )
            )

          matched_str = String.downcase(matched)

          is_self_invite =
            (own_code != "" and String.contains?(matched_str, own_code)) or
              (vanity != "" and String.contains?(matched_str, vanity))

          if not is_self_invite do
            unless e.dryRun do
              emit_incident(e, "AUTOMOD_BLOCK", matched, "filterInvites")
            end

            %{
              allowed: false,
              status: 400,
              error: "AUTOMOD_INVITE_FILTERED",
              rule: "filterInvites",
              matchedKeyword: matched,
              message:
                "Pesan diblokir: tautan undangan komunitas luar tidak diizinkan oleh kebijakan keamanan colony."
            }
          end

        _ ->
          nil
      end
    end
  end

  defp run_rate_checks(e) do
    repeated_spam_block(e) || explicit_media_block(e) || unverified_uploads_block(e) ||
      new_member_rate_limit_block(e)
  end

  defp repeated_spam_block(e) do
    if e.safety.autoMod.blockSpamRepeated and e.contentStr != "" do
      char_flood = Regex.match?(~r/(.)\1{8,}/, e.contentStr)

      key = "#{e.hubId}:#{e.channelId || "ch"}:#{e.senderId || e.senderName}"
      prev = State.get_repeated(key)
      now = System.system_time(:millisecond)

      is_repeat =
        not e.dryRun and prev != nil and prev.content == String.trim(e.contentStr) and
          now - prev.time < 5000

      if char_flood or is_repeat do
        keyword = if char_flood, do: "character-flood", else: "duplicate-spam"

        unless e.dryRun do
          emit_incident(e, "AUTOMOD_BLOCK", keyword, "blockSpamRepeated")
        end

        %{
          allowed: false,
          status: 400,
          error: "AUTOMOD_REPEATED_SPAM",
          rule: "blockSpamRepeated",
          matchedKeyword: keyword,
          message:
            "Pesan diblokir oleh AutoMod: spam pesan berulang atau pemanjangan karakter terdeteksi."
        }
      else
        unless e.dryRun do
          State.put_repeated(key, %{content: String.trim(e.contentStr), time: now})
        end

        nil
      end
    end
  end

  defp explicit_media_block(e) do
    if e.safety.dmSpamProtection.filterExplicitMedia and e.atts != [] and not e.isPrivileged do
      has_explicit_att =
        Enum.any?(e.atts, fn att ->
          Regex.match?(@explicit_url_or_name_pattern, "#{att["name"] || ""} #{att["url"] || ""}")
        end)

      sensitivity =
        Content.classify_message_sensitivity(e.contentStr, e.atts, nil, %{scanSafeDm: true})

      if has_explicit_att or sensitivity.sensitivity in ["graphic", "mature"] do
        unless e.dryRun do
          emit_incident(e, "AUTOMOD_BLOCK", "explicit-media", "filterExplicitMedia")
        end

        %{
          allowed: false,
          status: 400,
          error: "AUTOMOD_EXPLICIT_MEDIA",
          rule: "filterExplicitMedia",
          matchedKeyword: "explicit-media",
          message: "Unggahan media eksplisit diblokir oleh Filter Keamanan Colony."
        }
      end
    end
  end

  defp unverified_uploads_block(e) do
    if not e.dryRun and e.safety.permissions.disableUploadsUnverified and e.atts != [] and
         not e.isModeratorOrHigher do
      is_verified =
        if e.senderId not in ["", "default-user"] and
             not String.starts_with?(e.senderId, "guest_") do
          db_verified =
            case Anticeil.Core.Db.query(
                   "SELECT email_verified, created_at FROM anticeil_users WHERE id = $1 LIMIT 1",
                   [e.senderId]
                 ) do
              {:ok, [row | _]} ->
                age_ms =
                  if row["created_at"],
                    do: System.system_time(:millisecond) - Time.parse_ms(row["created_at"]),
                    else: 99_999_999

                row["email_verified"] == true and age_ms >= 10 * 60_000

              _ ->
                false
            end

          kv_verified =
            case Kv.get("user_verification_#{e.senderId}", nil) do
              %{"verified" => true} -> true
              _ -> false
            end

          db_verified or kv_verified
        else
          false
        end

      if not is_verified do
        %{
          allowed: false,
          status: 403,
          error: "UPLOADS_REQUIRE_VERIFICATION",
          rule: "disableUploadsUnverified",
          message:
            "Unggahan lampiran dibatasi hingga akun Anda terverifikasi oleh kebijakan keamanan colony."
        }
      end
    end
  end

  defp new_member_rate_limit_block(e) do
    if not e.dryRun and e.safety.dmSpamProtection.rateLimitNewMembers and
         not e.isModeratorOrHigher and
         e.senderId not in ["", "default-user"] do
      joined_at_iso =
        case Anticeil.Core.Db.query(
               "SELECT created_at FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
               [e.hubId, e.senderId]
             ) do
          {:ok, [row | _]} ->
            if row["created_at"], do: Time.to_js_iso(row["created_at"]), else: nil

          _ ->
            nil
        end

      joined_at_iso =
        joined_at_iso || Kv.get("colony_member_joined_#{e.hubId}_#{e.senderId}", nil)

      if joined_at_iso &&
           System.system_time(:millisecond) - Time.parse_ms(joined_at_iso) < 10 * 60_000 do
        rl_key = "#{e.hubId}:#{e.senderId}"
        last_sent = State.get_rate(rl_key)
        now = System.system_time(:millisecond)

        if now - last_sent < 5000 do
          wait_sec = ceil((5000 - (now - last_sent)) / 1000)

          %{
            allowed: false,
            status: 429,
            error: "NEW_MEMBER_RATE_LIMIT",
            rule: "rateLimitNewMembers",
            message: "Anggota baru memiliki batas kirim cepat. Coba lagi dalam #{wait_sec} detik."
          }
        else
          State.put_rate(rl_key, now)
          nil
        end
      end
    end
  end

  defp emit_incident(e, type, matched_keyword, rule) do
    Audit.record_colony_audit_log(%{
      hubId: e.hubId,
      action: type,
      actorId: "automod",
      actorName: "AutoMod",
      targetName: e.senderName,
      details: %{
        "rule" => rule || type,
        "keyword" => matched_keyword,
        "matchedKeyword" => matched_keyword,
        "channelId" => e.channelId
      }
    })

    EventBus.publish("automod:incident", %{
      "hubId" => e.hubId,
      "channelId" => e.channelId,
      "senderId" => e.senderId,
      "action" => type,
      "rule" => rule || type,
      "keyword" => matched_keyword
    })
  end

  defp format_id_datetime(iso) do
    ms = Time.parse_ms(iso)

    if ms == 0 do
      to_string(iso)
    else
      dt = DateTime.from_unix!(ms, :millisecond)

      "#{dt.day}/#{dt.month}/#{dt.year} #{pad2(dt.hour)}.#{pad2(dt.minute)}.#{pad2(dt.second)}"
    end
  end

  defp pad2(value), do: value |> Integer.to_string() |> String.pad_leading(2, "0")
end
