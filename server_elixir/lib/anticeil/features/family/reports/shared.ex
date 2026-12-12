defmodule AnticeilChatApi.Features.Family.Reports.Shared do
  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Family.{Links, Profile, Utils}

  def create_shared_safety_report(opts) do
    db_ready = Profile.ensure_family_tables()

    report = %{
      id: "frep_#{System.system_time(:millisecond)}_#{random_suffix()}",
      reporterTeenId: opts.teenId,
      category: String.slice(to_string(opts.category || "other"), 0, 64),
      targetSummary: String.slice(String.trim(to_string(opts.targetSummary || "")), 0, 256),
      reason: String.slice(String.trim(to_string(opts.reason || "")), 0, 1000),
      shareWithGuardian: opts.shareWithGuardian == true,
      status: "submitted",
      createdAt: Time.now_iso()
    }

    if db_ready do
      Db.query(
        """
        INSERT INTO anticeil_family_shared_reports
          (id, reporter_teen_id, category, target_summary, reason, share_with_guardian, status, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
        """,
        [
          report.id,
          report.reporterTeenId,
          report.category,
          report.targetSummary,
          report.reason,
          report.shareWithGuardian,
          report.status
        ]
      )
    else
      existing = Kv.get("family_reports_kv_#{opts.teenId}", [])
      existing = if is_list(existing), do: existing, else: []
      Kv.set("family_reports_kv_#{opts.teenId}", [report | existing])
    end

    if report.shareWithGuardian do
      teen_info = Utils.resolve_user_summary_by_id(opts.teenId)

      Links.list_family_links_for_user(opts.teenId)
      |> Enum.filter(&(&1.status == "active" and &1.teenId == opts.teenId))
      |> Enum.each(fn link ->
        Profile.push_family_notification(%{
          userId: link.guardianId,
          actorId: opts.teenId,
          actorName: teen_info.name,
          actorAvatar: teen_info.avatarUrl,
          type: "family_safety_report_shared",
          title: "Laporan Keamanan Dibagikan Remaja",
          summary:
            "#{teen_info.name} membagikan laporan (#{report.category}): #{report.targetSummary}"
        })
      end)
    end

    report
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(4) |> Base.encode16(case: :lower) |> String.slice(0, 5)
  end
end
