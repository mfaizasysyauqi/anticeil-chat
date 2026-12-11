import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { getReqUserId } from '../../../../core/infrastructure/db';
import {
  createSharedSafetyReport,
  formatFamilyStateForUser,
  generateAndDispatchWeeklyDigest,
  getFamilyMemberActivity,
  incrementTodayScreenTimeMinutes,
  initiateFamilyConnection,
  regenerateFamilyInviteCode,
  removeFamilyConnection,
  respondToFamilyRequest,
  updateFamilyProfileSettings,
  updateTeenControlsByGuardian,
} from '../../data/repositories/family.service';

type HttpMethod = 'get' | 'post' | 'put' | 'delete';

function registerDual(
  app: FastifyInstance,
  method: HttpMethod,
  v1Path: string,
  handler: (req: any, reply: any) => Promise<any> | any,
) {
  for (const fullUrl of [v1Path, `/api${v1Path}`]) {
    if (!app.hasRoute({ method: method.toUpperCase() as any, url: fullUrl })) {
      (app[method] as any)(fullUrl, handler);
    }
  }
}

export const familyRoutes: FastifyPluginAsync = async (app) => {
  const io = (app as any).io;

  const requireAuth = (req: any, reply: any): string | null => {
    const userId = getReqUserId(req);
    if (!userId || userId === 'default-user' || userId === 'anonymous') {
      reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Masuk diperlukan untuk mengakses Family Center.' });
      return null;
    }
    return userId;
  };

  registerDual(app, 'get', '/v1/users/me/family', async (req, reply) => {
    const userId = getReqUserId(req);
    if (!userId || userId === 'default-user' || userId === 'anonymous') {
      return reply.send({
        myInviteCode: '',
        familyTabEnabled: true,
        familyEmailsEnabled: true,
        lastDigestSentAt: null,
        teens: [],
        guardians: [],
        connections: [],
        pendingIncoming: [],
        pendingOutgoing: [],
        activeRestrictions: {
          isSupervised: false,
          guardianCount: 0,
          isScreenTimeBlocked: false,
          screenTimeReason: null,
          screenTimeUnlockLabel: null,
          usedMinutesToday: 0,
          dailyLimitMinutes: null,
          bedtimeRange: null,
          blockedByGuardianName: null,
          spendingCap: {
            enabled: false,
            monthlyCapIdr: null,
            monthlySpentIdr: 0,
            remainingCapIdr: null,
          },
          enforcedSafeguards: {
            lockSensitiveFilters: false,
            blockMatureMedia: false,
            blockGraphicMedia: false,
            restrictDmsToFriendsOnly: false,
            restrictFriendRequests: false,
            blockAgeRestrictedCommands: false,
            blockNsfwColonies: false,
          },
        },
      });
    }
    return formatFamilyStateForUser(userId);
  });

  registerDual(app, 'post', '/v1/users/me/family/invite-code/regenerate', async (req, reply) => {
    const userId = requireAuth(req, reply);
    if (!userId) return;
    await regenerateFamilyInviteCode(userId);
    const state = await formatFamilyStateForUser(userId);
    return { success: true, ...state };
  });

  registerDual(app, 'post', '/v1/users/me/family/connect', async (req, reply) => {
    const userId = requireAuth(req, reply);
    if (!userId) return;
    const body = (req.body as any) || {};
    const username = body.username || body.name;
    const inviteCode = body.inviteCode;
    const role: 'teen' | 'guardian' = body.role === 'guardian' ? 'guardian' : 'teen';

    if (!String(username || '').trim() && !String(inviteCode || '').trim()) {
      return reply.status(400).send({ error: 'INVALID_INPUT', message: 'Username atau kode pairing wajib diisi.' });
    }

    const res = await initiateFamilyConnection({ callerId: userId, username, inviteCode, role, io });
    if (!res.ok) {
      return reply.status(res.status || 400).send({ error: 'CONNECT_FAILED', message: res.error });
    }

    const state = await formatFamilyStateForUser(userId);
    return { success: true, autoAccepted: Boolean(res.autoAccepted), link: res.link, ...state };
  });

  registerDual(app, 'post', '/v1/users/me/family/requests/:linkId/respond', async (req, reply) => {
    const userId = requireAuth(req, reply);
    if (!userId) return;
    const { linkId } = req.params as { linkId: string };
    const action = (req.body as any)?.action;
    if (action !== 'accept' && action !== 'decline' && action !== 'cancel') {
      return reply.status(400).send({ error: 'INVALID_ACTION', message: 'Aksi harus accept, decline, atau cancel.' });
    }

    const res = await respondToFamilyRequest({ callerId: userId, linkId, action, io });
    if (!res.ok) {
      return reply.status(res.status || 400).send({ error: 'RESPOND_FAILED', message: res.error });
    }
    const state = await formatFamilyStateForUser(userId);
    return { success: true, ...state };
  });

  registerDual(app, 'put', '/v1/users/me/family/settings', async (req, reply) => {
    const userId = requireAuth(req, reply);
    if (!userId) return;
    const body = (req.body as any) || {};
    await updateFamilyProfileSettings(userId, {
      ...(typeof body.familyTabEnabled === 'boolean' ? { familyTabEnabled: body.familyTabEnabled } : {}),
      ...(typeof body.familyEmailsEnabled === 'boolean' ? { familyEmailsEnabled: body.familyEmailsEnabled } : {}),
    });
    const state = await formatFamilyStateForUser(userId);
    return { success: true, ...state };
  });

  registerDual(app, 'delete', '/v1/users/me/family/connections/:connectionId', async (req, reply) => {
    const userId = requireAuth(req, reply);
    if (!userId) return;
    const { connectionId } = req.params as { connectionId: string };
    const res = await removeFamilyConnection({ callerId: userId, connectionId, io });
    if (!res.ok) {
      return reply.status(404).send({ error: 'NOT_FOUND', message: res.error });
    }
    const state = await formatFamilyStateForUser(userId);
    return { success: true, id: connectionId, ...state };
  });

  registerDual(app, 'get', '/v1/users/me/family/activity/:memberId', async (req, reply) => {
    const userId = requireAuth(req, reply);
    if (!userId) return;
    const { memberId } = req.params as { memberId: string };
    const resolvedMember = memberId === 'me' ? userId : memberId;
    const days = Number((req.query as any)?.days || 7);

    const res = await getFamilyMemberActivity({
      callerId: userId,
      targetMemberId: resolvedMember,
      days,
    });
    if (!res.ok) {
      return reply.status(res.status || 403).send({ error: 'FORBIDDEN', message: res.error });
    }
    return res;
  });

  registerDual(app, 'put', '/v1/users/me/family/controls/:teenId', async (req, reply) => {
    const userId = requireAuth(req, reply);
    if (!userId) return;
    const { teenId } = req.params as { teenId: string };
    const body = (req.body as any) || {};

    const res = await updateTeenControlsByGuardian({
      guardianId: userId,
      teenId,
      screenTime: body.screenTime,
      spendingCap: body.spendingCap,
      safeguards: body.safeguards,
      io,
    });
    if (!res.ok) {
      return reply.status(res.status || 403).send({ error: 'CONTROLS_UPDATE_FAILED', message: res.error });
    }

    const state = await formatFamilyStateForUser(userId);
    return { success: true, link: res.link, ...state };
  });

  registerDual(app, 'post', '/v1/users/me/family/screen-time/ping', async (req, reply) => {
    const userId = requireAuth(req, reply);
    if (!userId) return;
    const deltaMinutes = Math.min(5, Math.max(0, Number((req.body as any)?.minutes ?? 1)));
    const activeRestrictions = await incrementTodayScreenTimeMinutes(userId, deltaMinutes);
    return { success: true, activeRestrictions };
  });

  registerDual(app, 'post', '/v1/users/me/family/reports', async (req, reply) => {
    const userId = requireAuth(req, reply);
    if (!userId) return;
    const body = (req.body as any) || {};
    const targetSummary = String(body.targetSummary || '').trim();
    const reason = String(body.reason || '').trim();
    if (!targetSummary || !reason) {
      return reply.status(400).send({ error: 'INVALID_REPORT', message: 'Subjek dan alasan laporan wajib diisi.' });
    }

    const report = await createSharedSafetyReport({
      teenId: userId,
      category: body.category || 'other',
      targetSummary,
      reason,
      shareWithGuardian: body.shareWithGuardian !== false,
      io,
    });
    return { success: true, report };
  });

  registerDual(app, 'post', '/v1/users/me/family/digest/send', async (req, reply) => {
    const userId = requireAuth(req, reply);
    if (!userId) return;
    const res = await generateAndDispatchWeeklyDigest(userId, io);
    return res;
  });
};
