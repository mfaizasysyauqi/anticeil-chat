import crypto from 'crypto';
import { env } from '../../../../core/config/env';
import { kvGet, kvSet, sharedMemoryKv } from '../../../../core/infrastructure/db';
import { dispatchUserNotifications } from './notifications-audit.service';
import { emitColonySafetyIncident } from './moderation.automod';
import { loadColonySafetyContext } from './moderation.safety';
import type { ModerationRuntimeCtx } from './moderation.runtime';

/** Issues an HMAC-signed anti-bot join challenge when suspicious join activity requires verification. */
export function issueJoinCaptchaChallenge(hubId: string, userId: string) {
  const a = crypto.randomInt(2, 10);
  const b = crypto.randomInt(2, 10);
  const answer = String(a + b);
  const exp = Date.now() + 5 * 60_000;
  const payload = `${hubId}:${userId}:${answer}:${exp}`;
  const sig = crypto.createHmac('sha256', env.jwtSecret()).update(payload).digest('hex');
  const challengeToken = Buffer.from(JSON.stringify({ hubId, userId, exp, sig })).toString('base64url');

  return {
    provider: (process.env.TURNSTILE_SECRET_KEY || '').trim() ? ('turnstile' as const) : ('anticeil_challenge' as const),
    challengeToken,
    prompt: `Verifikasi Anti-Bot: Berapakah hasil dari ${a} + ${b}?`,
  };
}

/** Verifies Cloudflare Turnstile or signed Anti-Bot challenge proof on suspicious join. */
export async function verifyJoinCaptchaProof(
  hubId: string,
  userId: string,
  body: any
): Promise<boolean> {
  const turnstileSecret = (process.env.TURNSTILE_SECRET_KEY || '').trim();
  const cfToken = body?.turnstileToken || body?.captchaToken;
  if (turnstileSecret && typeof cfToken === 'string' && cfToken.length > 10 && !body?.challengeToken) {
    try {
      const form = new URLSearchParams({ secret: turnstileSecret, response: cfToken });
      const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: form,
      });
      const json: any = await res.json();
      return Boolean(json?.success);
    } catch {
      return false;
    }
  }

  const rawToken = String(body?.challengeToken || '');
  const rawAnswer = String(body?.challengeAnswer ?? body?.captchaAnswer ?? '').trim();
  if (!rawToken || !rawAnswer) return false;
  try {
    const parsed = JSON.parse(Buffer.from(rawToken, 'base64url').toString('utf8'));
    if (!parsed || parsed.hubId !== hubId || parsed.userId !== userId) return false;
    if (Date.now() > Number(parsed.exp || 0)) return false;
    const expectedPayload = `${hubId}:${userId}:${rawAnswer}:${parsed.exp}`;
    const expectedSig = crypto.createHmac('sha256', env.jwtSecret()).update(expectedPayload).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(expectedSig), Buffer.from(String(parsed.sig || '')));
  } catch {
    return false;
  }
}

/** Tracks per-colony join velocity, enforces suspicious join CAPTCHA, and fires Raid Alerts + Auto-Pause. */
export async function evaluateJoinRaidAndChallenge(
  ctx: ModerationRuntimeCtx,
  params: {
    hubId: string;
    hubName: string;
    ownerId?: string | null;
    userId: string;
    req: any;
  }
): Promise<
  | { allowed: true }
  | { allowed: false; status: number; error: string; message: string; challenge?: any }
> {
  const { safety } = await loadColonySafetyContext(ctx, { hubId: params.hubId });
  const now = Date.now();
  const windowKey = `colony_join_velocity_${params.hubId}`;
  const rawEntries = (sharedMemoryKv.get(windowKey) as Array<{ userId: string; time: number }> | undefined) || [];
  const activeEntries = rawEntries.filter((e) => e && now - e.time < 60_000 && e.userId !== params.userId);
  const nextRecent = [...activeEntries, { userId: params.userId, time: now }];
  sharedMemoryKv.set(windowKey, nextRecent);

  const isExplicitSuspicious =
    params.req?.headers?.['x-suspicious-join'] === 'true' || Boolean(params.req?.body?.requireCaptcha);
  const joinVelocityCount = nextRecent.length;
  const isRaidInflux = joinVelocityCount >= 5;
  const isSuspiciousVelocity = joinVelocityCount >= 3 || isExplicitSuspicious;

  if (isRaidInflux) {
    if (safety.raidProtection.raidAlerts) {
      await emitColonySafetyIncident(ctx, {
        hubId: params.hubId,
        type: 'RAID_ALERT',
        targetName: params.hubName || params.hubId,
        matchedKeyword: `${joinVelocityCount} join / 60s`,
        rule: 'raidAlerts',
        reason: `Lonjakan bergabung mencurigakan terdeteksi (${joinVelocityCount} pengguna dalam 60 detik).`,
      });
      if (params.ownerId && params.ownerId !== params.userId) {
        await dispatchUserNotifications({
          ds: ctx.ds,
          dbReady: ctx.dbReady,
          app: ctx.app,
          recipientIds: [params.ownerId],
          actorId: 'automod',
          actorName: 'Anticeil Guard',
          type: 'system',
          title: `Peringatan Raid: ${params.hubName}`,
          summary: `Lonjakan ${joinVelocityCount} join baru dalam 60 detik terdeteksi di ${params.hubName}.`,
          colonyId: params.hubId,
          hubName: params.hubName,
        }).catch(() => {});
      }
    }

    if (safety.raidProtection.autoPauseInvites) {
      const pauseKey = `colony_security_pause_${params.hubId}`;
      const existingPause = await kvGet<any>(pauseKey, null);
      if (!existingPause?.isPaused) {
        await kvSet(pauseKey, {
          isPaused: true,
          pauseDuration: '2 hours',
          pauseDMs: false,
          pausedUntil: new Date(Date.now() + 2 * 3600_000).toISOString(),
          updatedBy: 'automod',
          reason: 'auto_raid_influx',
          updatedAt: new Date().toISOString(),
        });
        await emitColonySafetyIncident(ctx, {
          hubId: params.hubId,
          type: 'INVITES_PAUSED',
          targetName: params.hubName || params.hubId,
          matchedKeyword: 'autoPauseInvites',
          rule: 'autoPauseInvites',
          reason: 'Undangan dijeda otomatis selama 2 jam karena lonjakan join (Raid Protection).',
        });
      }
      return {
        allowed: false,
        status: 403,
        error: 'INVITES_PAUSED',
        message: 'Tautan undangan ke colony ini dijeda sementara secara otomatis oleh proteksi Anti-Raid.',
      };
    }
  }

  if (safety.raidProtection.captchaOnJoin && isSuspiciousVelocity) {
    const solved = await verifyJoinCaptchaProof(params.hubId, params.userId, params.req?.body || {});
    if (!solved) {
      const challenge = issueJoinCaptchaChallenge(params.hubId, params.userId);
      return {
        allowed: false,
        status: 403,
        error: 'CAPTCHA_REQUIRED',
        message: 'Aktivitas bergabung mencurigakan terdeteksi. Selesaikan verifikasi anti-bot terlebih dahulu.',
        challenge,
      };
    }
  }

  return { allowed: true };
}
