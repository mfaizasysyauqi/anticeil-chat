defmodule AnticeilChatApi.Features.Family.Digest do
  alias AnticeilChatApi.Core.Time
  alias AnticeilChatApi.Features.Family.{Profile, Reports.Activity, State, Utils}

  def generate_and_dispatch_weekly_digest(guardian_id) do
    profile = Profile.ensure_family_profile(guardian_id)
    state = State.format_family_state_for_user(guardian_id)

    teen_summaries =
      state.teens
      |> Enum.map(fn teen ->
        act =
          Activity.get_family_member_activity(%{
            callerId: guardian_id,
            targetMemberId: teen.targetUserId,
            days: 7
          })

        if act.ok do
          %{teen: act.member, totals: act.totals}
        else
          nil
        end
      end)
      |> Enum.reject(&is_nil/1)

    now_iso = Time.now_iso()
    db_ready = Profile.ensure_family_tables()

    if db_ready do
      AnticeilChatApi.Core.Db.query(
        "UPDATE anticeil_family_profiles SET last_digest_sent_at = NOW(), updated_at = NOW() WHERE user_id = $1",
        [guardian_id]
      )
    end

    kv_profiles = AnticeilChatApi.Core.Kv.get("family_profiles_kv", %{})
    kv_profiles = if is_map(kv_profiles), do: kv_profiles, else: %{}

    if kv_profiles[guardian_id] do
      updated =
        Map.update!(kv_profiles, guardian_id, fn entry ->
          entry |> Map.put("lastDigestSentAt", now_iso)
        end)

      AnticeilChatApi.Core.Kv.set("family_profiles_kv", updated)
    end

    guardian_info = Utils.resolve_user_summary_by_id(guardian_id)

    subject =
      "[Anticeil Family Center] Ringkasan Aktivitas Mingguan (#{length(teen_summaries)} Remaja)"

    text_lines =
      Enum.map(teen_summaries, fn s ->
        "• #{s.teen.name} (@#{s.teen.username}): #{s.totals.newFriendsCount} teman baru, #{s.totals.activeColoniesCount} colony aktif, #{s.totals.messagedOrCalledCount} kontak pesan/panggilan, #{s.totals.voiceVideoMinutes} menit suara/video, Rp #{Utils.format_number_id(s.totals.totalSpentIdr)} belanja, #{s.totals.sharedReportsCount} laporan keamanan."
      end)

    email_dispatched = maybe_send_email(profile, guardian_info, subject, teen_summaries)

    Profile.push_family_notification(%{
      userId: guardian_id,
      actorId: guardian_id,
      actorName: "Anticeil Family Center",
      type: "family_weekly_digest",
      title: "Ringkasan Mingguan Family Center Siap",
      summary:
        if(length(teen_summaries) > 0,
          do: Enum.join(text_lines, " | "),
          else: "Belum ada remaja terhubung untuk ringkasan minggu ini."
        )
    })

    %{
      success: true,
      sentAt: now_iso,
      recipientEmail: guardian_info.email,
      emailDispatched: email_dispatched,
      familyEmailsEnabled: profile.familyEmailsEnabled,
      subject: subject,
      summaries: teen_summaries
    }
  end

  defp maybe_send_email(profile, guardian_info, subject, teen_summaries) do
    resend_key = (System.get_env("RESEND_API_KEY") || "") |> String.trim()

    from_email =
      (System.get_env("RESEND_FROM_EMAIL") || "Family Center <no-reply@anticeil.com>")
      |> String.trim()

    if profile.familyEmailsEnabled and resend_key != "" and guardian_info.email not in [nil, ""] do
      html_body = """
      <div style="font-family:Inter,sans-serif;background:#0a0b0d;color:#f4f4f5;padding:24px;border-radius:12px;">
        <h2 style="margin:0 0 8px;">Anticeil Family Center – Ringkasan 7 Hari</h2>
        <p style="color:#a1a1aa;font-size:13px;">Halo #{guardian_info.name}, berikut ringkasan transparan aktivitas akun remaja Anda selama 7 hari terakhir (isi pesan &amp; suara tetap dirahasiakan):</p>
        <ul>#{Enum.map_join(teen_summaries, "", fn s -> "<li style=\"margin:8px 0;\"><strong>#{s.teen.name}</strong>: #{s.totals.newFriendsCount} teman baru, #{s.totals.activeColoniesCount} colony, #{s.totals.voiceVideoMinutes} menit voice/video, Rp #{Utils.format_number_id(s.totals.totalSpentIdr)} belanja</li>" end)}</ul>
      </div>
      """

      case Req.post("https://api.resend.com/emails",
             json: %{
               from: from_email,
               to: [guardian_info.email],
               subject: subject,
               html: html_body
             },
             headers: [{"authorization", "Bearer #{resend_key}"}],
             retry: false
           ) do
        {:ok, %{status: status}} when status < 400 -> true
        _ -> false
      end
    else
      false
    end
  end
end
