import type { ModerationRuntimeCtx } from '../../data/repositories/moderation.runtime';
import type { normalizeSafetySettings } from '../../data/repositories/moderation.safety';

export type AutomodBlockResult = {
  allowed: false;
  status: number;
  error: string;
  message: string;
  rule: string;
  matchedKeyword?: string;
};

export interface AutomodEvalContext {
  ctx: ModerationRuntimeCtx;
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
  };
  safety: ReturnType<typeof normalizeSafetySettings>;
  effectiveHubId: string;
  senderId: string;
  senderName: string;
  isPrivileged: boolean;
  isModeratorOrHigher: boolean;
  contentStr: string;
  lowerContent: string;
  atts: any[];
  dryRun: boolean;
  hubRow: any;
}
