defmodule Anticeil.Features.Community.Automod do
  alias Anticeil.Core.{Kv, Time}
  alias Anticeil.Core.Events.EventBus
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Features.Community.Runtime.AutomodState, as: State
  alias Anticeil.Features.Community.Moderation.{Members, Safety}
  alias Anticeil.Shared.Compute.RustBridge

  require Logger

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
      atts: attachments,
      dryRun: dry_run,
      safety: safety,
      hubRow: hub_row
    }

    verdict = evaluate_policy(eval)

    timeout_block || run_content_checks(eval, verdict) || run_rate_checks(eval, verdict) ||
      %{allowed: true}
  end

  defp evaluate_policy(e) do
    payload = %{
      "content" => e.contentStr,
      "attachments" => e.atts,
      "isPrivileged" => e.isPrivileged,
      "hubInviteCode" => hub_field(e.hubRow, "invite_code", "inviteCode"),
      "hubInviteVanity" => hub_field(e.hubRow, "custom_invite_vanity", "customInviteVanity"),
      "safety" => %{
        "blockEveryoneMentions" => e.safety.autoMod.blockEveryoneMentions,
        "restrictEveryoneMention" => e.safety.permissions.restrictEveryoneMention,
        "customBlocklist" => blocklist(e.safety.autoMod.customBlocklist),
        "blockFlaggedWords" => e.safety.autoMod.blockFlaggedWords,
        "blockSevereProfanity" => e.safety.autoMod.blockSevereProfanity,
        "blockKnownSpam" => e.safety.dmSpamProtection.blockKnownSpam,
        "filterInvites" => e.safety.dmSpamProtection.filterInvites,
        "blockSpamRepeated" => e.safety.autoMod.blockSpamRepeated,
        "filterExplicitMedia" => e.safety.dmSpamProtection.filterExplicitMedia
      }
    }

    case RustBridge.compute("content.evaluate_message", payload) do
      {:ok, verdict} when is_map(verdict) ->
        verdict

      {:error, reason} ->
        Logger.warning("evaluasi AutoMod di worker Rust gagal: #{inspect(reason)}")
        %{}
    end
  end

  defp hub_field(hub_row, snake_key, camel_key) do
    value = if is_map(hub_row), do: hub_row[snake_key] || hub_row[camel_key], else: nil
    to_string(value || "")
  end

  defp blocklist(entries) when is_list(entries), do: Enum.filter(entries, &is_binary/1)
  defp blocklist(_entries), do: []

  defp run_content_checks(e, verdict) do
    case verdict do
      %{"blockedRule" => rule, "matchedKeyword" => keyword} when is_binary(rule) ->
        unless e.dryRun do
          emit_incident(e, "AUTOMOD_BLOCK", keyword || rule, audit_rule(rule))
        end

        block_result(rule, keyword)

      _ ->
        nil
    end
  end

  defp audit_rule("blockEveryoneMentions"), do: "restrictEveryoneMention"
  defp audit_rule(rule), do: rule

  defp block_result("blockEveryoneMentions", keyword) do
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

  defp block_result("customBlocklist", keyword) do
    %{
      allowed: false,
      status: 400,
      error: "AUTOMOD_CUSTOM_KEYWORD",
      rule: "customBlocklist",
      matchedKeyword: keyword,
      message: "Pesan diblokir oleh AutoMod: mengandung frasa terlarang (\"#{keyword}\")."
    }
  end

  defp block_result("blockFlaggedWords", keyword) do
    %{
      allowed: false,
      status: 400,
      error: "AUTOMOD_FLAGGED_WORD",
      rule: "blockFlaggedWords",
      matchedKeyword: keyword,
      message: "Pesan diblokir oleh AutoMod: terdeteksi kata berisiko tinggi (\"#{keyword}\")."
    }
  end

  defp block_result("blockSevereProfanity", keyword) do
    %{
      allowed: false,
      status: 400,
      error: "AUTOMOD_PROFANITY",
      rule: "blockSevereProfanity",
      matchedKeyword: keyword,
      message: "Pesan diblokir oleh AutoMod: mengandung kata-kata kasar atau ujaran terlarang."
    }
  end

  defp block_result("blockKnownSpam", keyword) do
    %{
      allowed: false,
      status: 400,
      error: "AUTOMOD_KNOWN_SPAM",
      rule: "blockKnownSpam",
      matchedKeyword: keyword,
      message: "Pesan diblokir oleh Proteksi Spam: terdeteksi pola tautan phishing atau penipuan."
    }
  end

  defp block_result("filterInvites", keyword) do
    %{
      allowed: false,
      status: 400,
      error: "AUTOMOD_INVITE_FILTERED",
      rule: "filterInvites",
      matchedKeyword: keyword,
      message:
        "Pesan diblokir: tautan undangan komunitas luar tidak diizinkan oleh kebijakan keamanan colony."
    }
  end

  defp block_result(_rule, _keyword), do: nil

  defp run_rate_checks(e, verdict) do
    repeated_spam_block(e, verdict) || explicit_media_block(e, verdict) ||
      unverified_uploads_block(e) || new_member_rate_limit_block(e)
  end

  defp repeated_spam_block(e, verdict) do
    if e.safety.autoMod.blockSpamRepeated and e.contentStr != "" do
      char_flood = verdict["charFlood"] == true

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

  defp explicit_media_block(e, verdict) do
    if verdict["explicitMedia"] == true do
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
