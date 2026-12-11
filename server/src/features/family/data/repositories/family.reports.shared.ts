import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { listFamilyLinksForUser } from './family.links';
import { ensureFamilyTables, pushFamilyNotification } from './family.profile';
import { FamilySharedReport } from '../../domain/entities/family.types';
import { resolveUserSummaryById } from './family.utils';

export async function createSharedSafetyReport(opts: {
  teenId: string;
  category: string;
  targetSummary: string;
  reason: string;
  shareWithGuardian: boolean;
  io?: any;
}): Promise<FamilySharedReport> {
  const dbReady = await ensureFamilyTables();
  const report: FamilySharedReport = {
    id: `frep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    reporterTeenId: opts.teenId,
    category: String(opts.category || 'other').slice(0, 64),
    targetSummary: String(opts.targetSummary || '').trim().slice(0, 256),
    reason: String(opts.reason || '').trim().slice(0, 1000),
    shareWithGuardian: Boolean(opts.shareWithGuardian),
    status: 'submitted',
    createdAt: new Date().toISOString(),
  };

  if (dbReady) {
    try {
      await dbQuery(
        `INSERT INTO anticeil_family_shared_reports
          (id, reporter_teen_id, category, target_summary, reason, share_with_guardian, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
        [
          report.id,
          report.reporterTeenId,
          report.category,
          report.targetSummary,
          report.reason,
          report.shareWithGuardian,
          report.status,
        ],
      );
    } catch {}
  } else {
    const existing = await kvGet<FamilySharedReport[]>(`family_reports_kv_${opts.teenId}`, []);
    await kvSet(`family_reports_kv_${opts.teenId}`, [report, ...(Array.isArray(existing) ? existing : [])]);
  }

  if (report.shareWithGuardian) {
    const teenInfo = await resolveUserSummaryById(opts.teenId);
    const links = (await listFamilyLinksForUser(opts.teenId)).filter(
      (l) => l.status === 'active' && l.teenId === opts.teenId,
    );
    for (const l of links) {
      await pushFamilyNotification(opts.io, {
        userId: l.guardianId,
        actorId: opts.teenId,
        actorName: teenInfo.name,
        actorAvatar: teenInfo.avatarUrl,
        type: 'family_safety_report_shared',
        title: 'Laporan Keamanan Dibagikan Remaja',
        summary: `${teenInfo.name} membagikan laporan (${report.category}): ${report.targetSummary}`,
      });
    }
  }

  return report;
}
