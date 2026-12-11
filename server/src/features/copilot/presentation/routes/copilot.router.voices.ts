import crypto from 'crypto';
import type { FastifyInstance } from 'fastify';
import { dbQuery, kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { buildCopilotEntitlementState } from '../../data/repositories/copilot-entitlement.service';

export function registerCopilotVoicesRoutes(app: FastifyInstance, prefix: string): void {
  app.post(`${prefix}/v1/copilot/voices/clone`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const state = await buildCopilotEntitlementState(userId);
    if (state.wallet.planTier !== 'royal') {
      return reply.status(403).send({
        ok: false,
        code: 'ROYAL_TIER_REQUIRED',
        message: 'Custom Voice Cloning tersedia eksklusif untuk paket Royal Enterprise.',
      });
    }
    if (state.customCloneUsedSlots >= 2) {
      return reply.status(400).send({
        ok: false,
        code: 'CLONE_SLOT_LIMIT',
        message: 'Batas maksimal 2 slot suara kustom Royal sudah terpakai. Hapus salah satu untuk menambah baru.',
      });
    }
    const body = (req.body || {}) as {
      name?: string;
      language?: string;
      sampleRef?: string;
      baseVoiceId?: string;
      timbreStyle?: 'balanced' | 'warm' | 'crisp';
    };
    const name = String(body.name || '').trim().slice(0, 60);
    if (!name) {
      return reply.status(400).send({ ok: false, message: 'Nama profil suara wajib diisi.' });
    }
    const allowedBaseVoices = new Set(['af_heart', 'af_bella', 'af_sarah', 'am_adam', 'am_michael', 'bm_george', 'bm_daniel']);
    const baseVoice = allowedBaseVoices.has(String(body.baseVoiceId || '')) ? String(body.baseVoiceId) : 'bm_daniel';
    const timbreStyle = body.timbreStyle === 'warm' || body.timbreStyle === 'crisp' ? body.timbreStyle : 'balanced';
    const id = `clone_${crypto.randomBytes(6).toString('hex')}`;
    const embeddingRef = String(
      body.sampleRef || `clone:${baseVoice}:${timbreStyle}:${userId.slice(0, 8)}_${Date.now()}`
    ).slice(0, 120);
    try {
      await dbQuery(
        `INSERT INTO voice_profiles (id, name, provider, required_tier, embedding_ref, owner_user_id, language, description)
           VALUES ($1, $2, 'custom_clone', 'royal', $3, $4, $5, 'Royal Custom Voice Clone')`,
        [id, name, embeddingRef, userId, String(body.language || 'en').slice(0, 16)]
      );
    } catch {}
    const existingKv = await kvGet<any[]>(`copilot_custom_voices_${userId}`, []);
    await kvSet(`copilot_custom_voices_${userId}`, [
      ...(Array.isArray(existingKv) ? existingKv : []),
      {
        id,
        name,
        provider: 'custom_clone',
        requiredTier: 'royal',
        embeddingRef,
        ownerUserId: userId,
        language: String(body.language || 'en').slice(0, 16),
        description: 'Royal Custom Voice Clone',
        createdAt: new Date().toISOString(),
      },
    ]);
    const nextState = await buildCopilotEntitlementState(userId);
    return reply.send({ ok: true, id, state: nextState });
  });

  app.delete(`${prefix}/v1/copilot/voices/:id`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { id } = (req.params || {}) as { id: string };
    try {
      await dbQuery(
        `DELETE FROM voice_profiles WHERE id = $1 AND owner_user_id = $2 AND provider = 'custom_clone'`,
        [id, userId]
      );
    } catch {}
    const existingKv = await kvGet<any[]>(`copilot_custom_voices_${userId}`, []);
    await kvSet(
      `copilot_custom_voices_${userId}`,
      (Array.isArray(existingKv) ? existingKv : []).filter((v) => v?.id !== id)
    );
    const nextState = await buildCopilotEntitlementState(userId);
    return reply.send({ ok: true, state: nextState });
  });
}
