import { getActiveMemberTimeout } from './moderation.members';
import { loadColonySafetyContext } from './moderation.safety';
import { normalizeSafetySettings } from '../../domain/usecases/normalize-safety-settings';
import { runContentAutomodChecks } from './moderation.automod.checks-content';
import { runRateAutomodChecks } from './moderation.automod.checks-rate';
import type { AutomodBlockResult } from '../../domain/entities/moderation.automod.types';
import type { ModerationRuntimeCtx } from './moderation.runtime';

/** Evaluates a message, edit, or thread payload against all active Colony safety & AutoMod policies. */
export async function evaluateColonySafetyContent(
  ctx: ModerationRuntimeCtx,
  params: {
    hubId: string;
    channelId?: string | null;
    senderId?: string | null;
    senderName?: string | null;
    senderRole?: string | null;
    content?: string | null;
    attachments?: any[] | null;
    draftSafety?: any;
    dryRun?: boolean;
  }
): Promise<
  | { allowed: true }
  | AutomodBlockResult
> {
  const { hubId, hubRow, safety: savedSafety } = await loadColonySafetyContext(ctx, {
    hubId: params.hubId,
    channelId: params.channelId,
  });
  const safety = params.draftSafety ? normalizeSafetySettings(params.draftSafety) : savedSafety;
  const effectiveHubId = hubId || params.hubId;
  const senderId = String(params.senderId || '').trim();
  const senderName = String(params.senderName || 'Anggota');
  const senderRole = String(params.senderRole || 'member').toLowerCase();
  const isPrivileged = senderRole === 'owner' || senderRole === 'admin';
  const isModeratorOrHigher = isPrivileged || senderRole === 'moderator';
  const contentStr = String(params.content || '');
  const lowerContent = contentStr.toLowerCase();
  const atts = Array.isArray(params.attachments) ? params.attachments : [];
  const dryRun = Boolean(params.dryRun);

  if (!dryRun && effectiveHubId && senderId && senderId !== 'default-user' && senderId !== 'system') {
    const activeTimeout = await getActiveMemberTimeout(ctx, effectiveHubId, senderId);
    if (activeTimeout) {
      return {
        allowed: false,
        status: 403,
        error: 'USER_TIMED_OUT',
        rule: 'timeout',
        message: `Anda sedang dalam status timeout hingga ${new Date(activeTimeout.until).toLocaleString('id-ID')}.`,
      };
    }
  }

  const evalCtx = {
    ctx,
    params,
    safety,
    effectiveHubId,
    senderId,
    senderName,
    isPrivileged,
    isModeratorOrHigher,
    contentStr,
    lowerContent,
    atts,
    dryRun,
    hubRow,
  };

  const contentResult = await runContentAutomodChecks(evalCtx);
  if (contentResult) return contentResult;

  const rateResult = await runRateAutomodChecks(evalCtx);
  if (rateResult) return rateResult;

  return { allowed: true };
}
