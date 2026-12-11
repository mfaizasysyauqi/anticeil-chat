import crypto from 'crypto';
import type { FastifyInstance } from 'fastify';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  dbQuery,
  getDbUserProfile,
  kvGet,
  kvSet,
  requireAuthUserId,
  resolveAllowedRedirectUrl,
  verifyJwtToken,
  verifyPrincipalActive,
} from '../../../../core/infrastructure/db';
import { mayarService } from '../../../billing/data/repositories/mayar.service';
import {
  ensureCopilotTables,
  getCopilotSession,
  upsertCopilotSession,
  type CopilotMode,
  type CopilotTargetApp,
} from './copilot-db';
import {
  authorizeCopilotModeStart,
  buildCopilotEntitlementState,
  COPILOT_DEW_PACKS,
  creditCopilotDewSeconds,
  getOrSyncUserCopilotWallet,
  meterCopilotHeartbeat,
} from './copilot-entitlement.service';
import { getCachedUserCv, parseAndCacheUserCv, type ParsedCvSummary } from './cv-parser.service';
import {
  generateWarmupTurn,
  processApplicantTurn,
  processInterviewerTurn,
  transcribeCopilotAudio,
} from './copilot-ai.service';


const ALLOWED_MODES = new Set<CopilotMode>(['warm_up', 'interview', 'live_dub', 'full_assist']);

const ALLOWED_TARGET_APPS = new Set<CopilotTargetApp>(['colony_voice', 'google_meet', 'zoom', 'discord']);

export function sanitizeMode(raw?: string): CopilotMode {
  const m = String(raw || 'interview').trim().toLowerCase() as CopilotMode;
  return ALLOWED_MODES.has(m) ? m : 'interview';
}

export function sanitizeTargetApp(raw?: string): CopilotTargetApp {
  const t = String(raw || 'colony_voice').trim().toLowerCase() as CopilotTargetApp;
  return ALLOWED_TARGET_APPS.has(t) ? t : 'colony_voice';
}
