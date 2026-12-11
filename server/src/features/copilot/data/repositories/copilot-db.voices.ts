import { dbQuery, kvGet } from '../../../../core/infrastructure/db';
import { DEFAULT_KOKORO_PRESETS } from './copilot-db.presets';
import { ensureCopilotTables } from './copilot-db.schema';
import { CopilotPlanTier, VoiceProfileProvider, VoiceProfileRecord } from '../../domain/entities/copilot-db.types';

export async function listVoiceProfilesForUser(userId: string): Promise<VoiceProfileRecord[]> {
  await ensureCopilotTables();
  try {
    const rows = await dbQuery<any>(
      `SELECT id, name, provider, required_tier, embedding_ref, owner_user_id, language, description, created_at
       FROM voice_profiles
       WHERE owner_user_id IS NULL OR owner_user_id = $1
       ORDER BY provider ASC, created_at ASC`,
      [userId]
    );
    if (rows.length > 0) {
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        provider: r.provider as VoiceProfileProvider,
        requiredTier: r.required_tier as CopilotPlanTier,
        embeddingRef: r.embedding_ref,
        ownerUserId: r.owner_user_id || null,
        language: r.language || 'en',
        description: r.description || '',
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : undefined,
      }));
    }
  } catch {}
  const custom = await kvGet<VoiceProfileRecord[]>(`copilot_custom_voices_${userId}`, []);
  return [...DEFAULT_KOKORO_PRESETS, ...(Array.isArray(custom) ? custom : [])];
}
