import type { FastifyInstance } from 'fastify';
import { env } from '../../../../core/config/env';
import { getReqUserId, kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import {
  getDailyAiCreditsLimitForPlan,
  getEffectiveUserPlan,
  hasProAiModelAccess,
  loadUserDewBalance,
} from '../../../billing/data/repositories/order.service';
import { consumeAiCredits, registerDual } from '../../data/repositories/community-extras.shared';

export function registerAiAtlasRoutes(app: FastifyInstance) {
  registerDual(app, 'get', '/v1/users/me/ai-credits', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const todayKey = new Date().toISOString().slice(0, 10);
    const plan = await getEffectiveUserPlan(userId).catch(() => 'free');
    const maxDailyCredits = getDailyAiCreditsLimitForPlan(plan);
    const isUnlimited = plan === 'royal_enterprise';
    const proModelsUnlocked = hasProAiModelAccess(plan);
    const saved = await kvGet<{ dateKey?: string; used?: number }>(`ai_credits_${userId}`, { dateKey: todayKey, used: 0 });
    const usedToday = saved?.dateKey === todayKey ? Number(saved.used || 0) : 0;
    const bal = await loadUserDewBalance(userId).catch(() => null);
    return {
      plan,
      dateKey: todayKey,
      usedToday,
      maxDailyCredits,
      remainingCredits: isUnlimited ? 999999 : Math.max(0, maxDailyCredits - usedToday),
      isUnlimited,
      proModelsUnlocked,
      dewBalance: bal?.paidDew ?? 0,
      seasonalDew: bal?.seasonalDew ?? 0,
      totalDew: bal?.dew ?? 0,
      seasonKey: bal?.seasonKey,
      seasonLabel: bal?.seasonLabel,
      seasonEndsAt: bal?.seasonEndsAt,
    };
  });

  registerDual(app, 'post', '/v1/users/me/ai-credits/consume', async (req, reply) => {
    const userId = getReqUserId(req);
    if (!userId || userId === 'default-user') return reply.status(401).send({ error: 'Unauthorized' });
    const body = (req.body as any) || {};
    const rawAmount = Number(body.amount);
    const amount = Number.isFinite(rawAmount) ? Math.min(100, Math.max(1, Math.floor(rawAmount))) : 1;
    const result = await consumeAiCredits({
      userId,
      amount,
      modelId: typeof body.modelId === 'string' ? body.modelId : '',
      usingOwnApiKey: Boolean(body.usingOwnApiKey),
    });
    return reply.status(result.ok ? 200 : result.status).send(result.payload);
  });

  registerDual(app, 'post', '/v1/atlas/ai/chat', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = (req.body as any) || {};
    const modelId = String(body.model || '').trim();
    if (!modelId) return reply.status(400).send({ error: 'MODEL_REQUIRED', message: 'Model AI wajib dipilih.' });
    const messages = Array.isArray(body.messages) ? body.messages : [];
    if (messages.length === 0) return reply.status(400).send({ error: 'MESSAGES_REQUIRED', message: 'Pesan tidak boleh kosong.' });
    const omnirouteKey = env.ai.omnirouteApiKey();
    if (!omnirouteKey) {
      return reply.status(503).send({ error: 'AI_NOT_CONFIGURED', message: 'Layanan AI belum dikonfigurasi oleh admin.' });
    }

    const credit = await consumeAiCredits({ userId, amount: 1, modelId, usingOwnApiKey: false });
    if (!credit.ok) return reply.status(credit.status).send(credit.payload);

    const tools = Array.isArray(body.tools) ? body.tools : undefined;
    const temperature = typeof body.temperature === 'number' ? Math.max(0, Math.min(2, body.temperature)) : 0.2;

    try {
      const upstream = await fetch(`${env.ai.omnirouteBaseUrl()}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${omnirouteKey}`,
          'HTTP-Referer': env.frontendUrl,
          'X-Title': 'Anticeil Atlas Agent',
        },
        body: JSON.stringify({
          model: modelId,
          messages,
          ...(tools && tools.length > 0 ? { tools, tool_choice: body.tool_choice || 'auto' } : {}),
          temperature,
        }),
      });
      const data = await upstream.json().catch(() => ({}));
      return reply.status(upstream.status).send(data);
    } catch {
      return reply.status(502).send({ error: 'AI_UPSTREAM_UNREACHABLE', message: 'Gagal menghubungi layanan AI.' });
    }
  });

  registerDual(app, 'get', '/v1/users/me/atlas-workspace', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    return kvGet(`atlas_workspace_${userId}`, {
      projects: [],
      enabledSkills: [],
      pinnedProjects: {},
      sessionProjects: {},
    });
  });

  registerDual(app, 'put', '/v1/users/me/atlas-workspace', async (req, reply) => {
    const userId = getReqUserId(req);
    if (!userId || userId === 'default-user') return reply.status(401).send({ error: 'Unauthorized' });
    const current = await kvGet<any>(`atlas_workspace_${userId}`, {});
    const body = (req.body as any) || {};
    const next = {
      projects: Array.isArray(body.projects) ? body.projects : current.projects || [],
      enabledSkills: Array.isArray(body.enabledSkills) ? body.enabledSkills : current.enabledSkills || [],
      pinnedProjects: body.pinnedProjects && typeof body.pinnedProjects === 'object' ? body.pinnedProjects : current.pinnedProjects || {},
      sessionProjects: body.sessionProjects && typeof body.sessionProjects === 'object' ? body.sessionProjects : current.sessionProjects || {},
      updatedAt: new Date().toISOString(),
    };
    await kvSet(`atlas_workspace_${userId}`, next);
    return { success: true, ...next };
  });
}
