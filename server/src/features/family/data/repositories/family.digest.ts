import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { ensureFamilyProfile, ensureFamilyTables, pushFamilyNotification } from './family.profile';
import { getFamilyMemberActivity } from './family.reports';
import { formatFamilyStateForUser } from './family.state';
import { FamilyProfileRecord } from '../../domain/entities/family.types';
import { resolveUserSummaryById } from './family.utils';

export async function generateAndDispatchWeeklyDigest(guardianId: string, io?: any) {
  const profile = await ensureFamilyProfile(guardianId);
  const state = await formatFamilyStateForUser(guardianId);
  const teenSummaries = await Promise.all(
    state.teens.map(async (t: any) => {
      const act = await getFamilyMemberActivity({ callerId: guardianId, targetMemberId: t.targetUserId, days: 7 });
      if (!act.ok) return null;
      return {
        teen: act.member,
        totals: act.totals,
      };
    }),
  );
  const validSummaries = teenSummaries.filter((x): x is NonNullable<typeof x> => Boolean(x));
  const nowIso = new Date().toISOString();

  const dbReady = await ensureFamilyTables();
  if (dbReady) {
    await dbQuery(
      'UPDATE anticeil_family_profiles SET last_digest_sent_at = NOW(), updated_at = NOW() WHERE user_id = $1',
      [guardianId],
    ).catch(() => {});
  }
  const kvProfiles = await kvGet<Record<string, FamilyProfileRecord>>('family_profiles_kv', {});
  if (kvProfiles[guardianId]) {
    kvProfiles[guardianId].lastDigestSentAt = nowIso;
    await kvSet('family_profiles_kv', kvProfiles);
  }

  const guardianInfo = await resolveUserSummaryById(guardianId);
  const subject = `[Anticeil Family Center] Ringkasan Aktivitas Mingguan (${validSummaries.length} Remaja)`;
  const textLines = validSummaries.map(
    (s) =>
      `• ${s.teen.name} (@${s.teen.username}): ${s.totals.newFriendsCount} teman baru, ${s.totals.activeColoniesCount} colony aktif, ${s.totals.messagedOrCalledCount} kontak pesan/panggilan, ${s.totals.voiceVideoMinutes} menit suara/video, Rp ${s.totals.totalSpentIdr.toLocaleString('id-ID')} belanja, ${s.totals.sharedReportsCount} laporan keamanan.`,
  );

  // Optional Resend email dispatch if configured in env
  let emailDispatched = false;
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const fromEmail = (process.env.RESEND_FROM_EMAIL || 'Family Center <no-reply@anticeil.com>').trim();
  if (profile.familyEmailsEnabled && resendKey && guardianInfo.email) {
    try {
      const htmlBody = `
        <div style="font-family:Inter,sans-serif;background:#0a0b0d;color:#f4f4f5;padding:24px;border-radius:12px;">
          <h2 style="margin:0 0 8px;">Anticeil Family Center — Ringkasan 7 Hari</h2>
          <p style="color:#a1a1aa;font-size:13px;">Halo ${guardianInfo.name}, berikut ringkasan transparan aktivitas akun remaja Anda selama 7 hari terakhir (isi pesan & suara tetap dirahasiakan):</p>
          <ul>${validSummaries
            .map(
              (s) =>
                `<li style="margin:8px 0;"><strong>${s.teen.name}</strong>: ${s.totals.newFriendsCount} teman baru, ${s.totals.activeColoniesCount} colony, ${s.totals.voiceVideoMinutes} menit voice/video, Rp ${s.totals.totalSpentIdr.toLocaleString('id-ID')} belanja</li>`,
            )
            .join('')}</ul>
        </div>
      `;
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [guardianInfo.email],
          subject,
          html: htmlBody,
        }),
      });
      emailDispatched = res.ok;
    } catch {}
  }

  await pushFamilyNotification(io, {
    userId: guardianId,
    actorId: guardianId,
    actorName: 'Anticeil Family Center',
    type: 'family_weekly_digest',
    title: 'Ringkasan Mingguan Family Center Siap',
    summary:
      validSummaries.length > 0
        ? textLines.join(' | ')
        : 'Belum ada remaja terhubung untuk ringkasan minggu ini.',
  });

  return {
    success: true,
    sentAt: nowIso,
    recipientEmail: guardianInfo.email,
    emailDispatched,
    familyEmailsEnabled: profile.familyEmailsEnabled,
    subject,
    summaries: validSummaries,
  };
}
