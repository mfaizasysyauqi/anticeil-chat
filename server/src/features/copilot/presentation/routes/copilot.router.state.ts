import type { FastifyInstance } from 'fastify';
import { kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { buildCopilotEntitlementState } from '../../data/repositories/copilot-entitlement.service';
import { getCachedUserCv, parseAndCacheUserCv, type ParsedCvSummary } from '../../data/repositories/cv-parser.service';

export function registerCopilotStateRoutes(app: FastifyInstance, prefix: string): void {
  app.get(`${prefix}/v1/copilot/state`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const q = (req.query || {}) as { deviceHash?: string };
    const [state, cvProfile] = await Promise.all([
      buildCopilotEntitlementState(userId, q.deviceHash),
      getCachedUserCv(userId),
    ]);
    return reply.send({ ok: true, ...state, cvProfile });
  });

  const parseCvHandler = async (req: any, reply: any) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = (req.body || {}) as {
      fileName?: string;
      mimeType?: string;
      fileBase64?: string;
      rawText?: string;
      roleHint?: string;
    };
    try {
      const cvProfile = await parseAndCacheUserCv(userId, body);
      return reply.send({ ok: true, cvProfile });
    } catch (err: any) {
      return reply.status(400).send({
        ok: false,
        message: err?.message || 'Gagal memproses dokumen CV.',
      });
    }
  };

  app.post(`${prefix}/copilot/parse-cv`, parseCvHandler);
  app.post(`${prefix}/v1/copilot/parse-cv`, parseCvHandler);

  app.put(`${prefix}/v1/copilot/cv`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = (req.body || {}) as Partial<ParsedCvSummary> & { clear?: boolean; rawText?: string };
    if (body.clear) {
      await kvSet(`copilot_cv_profile_${userId}`, null);
      return reply.send({ ok: true, cvProfile: null });
    }
    if (body.rawText) {
      const cvProfile = await parseAndCacheUserCv(userId, { rawText: body.rawText, roleHint: body.headline });
      return reply.send({ ok: true, cvProfile });
    }
    const prev = await getCachedUserCv(userId);
    const next: ParsedCvSummary = {
      headline: String(body.headline ?? prev?.headline ?? 'Candidate Profile').slice(0, 140),
      skills: Array.isArray(body.skills) ? body.skills.map(String).slice(0, 12) : prev?.skills || [],
      roles: Array.isArray(body.roles) ? body.roles.map(String).slice(0, 5) : prev?.roles || [],
      projects: Array.isArray(body.projects) ? body.projects.map(String).slice(0, 5) : prev?.projects || [],
      metrics: Array.isArray(body.metrics) ? body.metrics.map(String).slice(0, 6) : prev?.metrics || [],
      summaryText: String(body.summaryText ?? prev?.summaryText ?? '').slice(0, 900),
      rawExcerpt: String(body.rawExcerpt ?? prev?.rawExcerpt ?? '').slice(0, 1500),
      fileName: body.fileName || prev?.fileName,
      updatedAt: new Date().toISOString(),
    };
    await kvSet(`copilot_cv_profile_${userId}`, next);
    return reply.send({ ok: true, cvProfile: next });
  });
}
