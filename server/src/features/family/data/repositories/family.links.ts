import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { ensureFamilyTables } from './family.profile';
import { FamilyLinkRecord, normalizeSafeguards, normalizeScreenTime, normalizeSpendingCap } from '../../domain/entities/family.types';

function mapDbLinkRow(r: any): FamilyLinkRecord {
  const parseJson = (val: any) => (typeof val === 'string' ? JSON.parse(val) : val);
  return {
    id: r.id,
    guardianId: r.guardian_id,
    teenId: r.teen_id,
    initiatedBy: r.initiated_by,
    status: r.status,
    screenTime: normalizeScreenTime(parseJson(r.screen_time_json)),
    spendingCap: normalizeSpendingCap(parseJson(r.spending_cap_json)),
    safeguards: normalizeSafeguards(parseJson(r.safeguards_json)),
    pairedAt: r.paired_at ? new Date(r.paired_at).toISOString() : null,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString(),
  };
}

export async function listFamilyLinksForUser(userId: string): Promise<FamilyLinkRecord[]> {
  const dbReady = await ensureFamilyTables();
  if (dbReady) {
    try {
      const rows = await dbQuery<any>(
        `SELECT * FROM anticeil_family_links
         WHERE (guardian_id = $1 OR teen_id = $1) AND status IN ('pending', 'active')
         ORDER BY COALESCE(paired_at, created_at) DESC`,
        [userId],
      );
      if (Array.isArray(rows)) {
        return rows.map(mapDbLinkRow);
      }
    } catch {}
  }

  const allKv = await kvGet<FamilyLinkRecord[]>('family_links_kv', []);
  return (Array.isArray(allKv) ? allKv : []).filter(
    (l) => (l.guardianId === userId || l.teenId === userId) && (l.status === 'pending' || l.status === 'active'),
  );
}

export async function saveFamilyLinkRecord(link: FamilyLinkRecord): Promise<void> {
  const dbReady = await ensureFamilyTables();
  if (dbReady) {
    try {
      await dbQuery(
        `INSERT INTO anticeil_family_links
          (id, guardian_id, teen_id, initiated_by, status, screen_time_json, spending_cap_json, safeguards_json, paired_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9, NOW())
         ON CONFLICT (guardian_id, teen_id) DO UPDATE SET
          id = EXCLUDED.id,
          initiated_by = EXCLUDED.initiated_by,
          status = EXCLUDED.status,
          screen_time_json = EXCLUDED.screen_time_json,
          spending_cap_json = EXCLUDED.spending_cap_json,
          safeguards_json = EXCLUDED.safeguards_json,
          paired_at = EXCLUDED.paired_at,
          updated_at = NOW()`,
        [
          link.id,
          link.guardianId,
          link.teenId,
          link.initiatedBy,
          link.status,
          JSON.stringify(link.screenTime),
          JSON.stringify(link.spendingCap),
          JSON.stringify(link.safeguards),
          link.pairedAt,
        ],
      );
      return;
    } catch {}
  }

  const allKv = await kvGet<FamilyLinkRecord[]>('family_links_kv', []);
  const filtered = (Array.isArray(allKv) ? allKv : []).filter(
    (l) => l.id !== link.id && !(l.guardianId === link.guardianId && l.teenId === link.teenId),
  );
  await kvSet('family_links_kv', [link, ...filtered]);
}

export async function deleteOrCancelFamilyLink(linkId: string, userId: string): Promise<FamilyLinkRecord | null> {
  const links = await listFamilyLinksForUser(userId);
  const found = links.find((l) => l.id === linkId);
  if (!found) return null;

  const dbReady = await ensureFamilyTables();
  if (dbReady) {
    try {
      await dbQuery(
        "UPDATE anticeil_family_links SET status = 'removed', updated_at = NOW() WHERE id = $1 AND (guardian_id = $2 OR teen_id = $2)",
        [linkId, userId],
      );
    } catch {}
  }

  const allKv = await kvGet<FamilyLinkRecord[]>('family_links_kv', []);
  const nextKv = (Array.isArray(allKv) ? allKv : []).map((l) =>
    l.id === linkId ? { ...l, status: 'removed' as const, updatedAt: new Date().toISOString() } : l,
  );
  await kvSet('family_links_kv', nextKv);
  return found;
}
