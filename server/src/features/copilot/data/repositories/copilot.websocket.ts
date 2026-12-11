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
import { sanitizeMode, sanitizeTargetApp } from './copilot.constants';

interface WsCopilotState {
  userId: string;
  sessionId: string | null;
  mode: CopilotMode;
  targetApp: CopilotTargetApp;
  sourceLang: string;
  targetLang: string;
  answerLanguage: 'id' | 'en';
  voiceId: string;
  targetRole: string;
  deviceHash?: string;
}

function sendWsJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export function attachCopilotWebSocketServer(app: FastifyInstance): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  app.server.on('upgrade', async (req, socket, head) => {
    const rawUrl = String(req.url || '');
    let pathname = rawUrl;
    let searchParams = new URLSearchParams();
    try {
      const parsed = new URL(rawUrl, 'http://localhost');
      pathname = parsed.pathname;
      searchParams = parsed.searchParams;
    } catch {}

    if (pathname !== '/ws/copilot' && pathname !== '/api/ws/copilot') {
      return; // Leave /api/socket.io and other upgrade handlers untouched
    }

    const authHeader = String(req.headers.authorization || '');
    const token = searchParams.get('token') || (authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '');
    const decoded = token ? verifyJwtToken(token) : null;
    const active = decoded ? await verifyPrincipalActive(decoded) : null;
    const userId = active?.id ? String(active.id) : active?.sub ? String(active.sub) : '';

    if (!userId) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req, userId);
    });
  });

  wss.on('connection', async (ws: WebSocket, _req: any, userId: string) => {
    const ctx: WsCopilotState = {
      userId,
      sessionId: null,
      mode: 'interview',
      targetApp: 'colony_voice',
      sourceLang: 'id',
      targetLang: 'en',
      answerLanguage: 'id',
      voiceId: 'kokoro_af_heart',
      targetRole: 'Software Engineer',
    };

    const initialWallet = await getOrSyncUserCopilotWallet(userId);
    sendWsJson(ws, {
      type: 'connected',
      userId,
      planTier: initialWallet.planTier,
      dewMinutesRemaining: Number((initialWallet.dewBalanceSeconds / 60).toFixed(2)),
    });

    ws.on('message', async (rawBuf) => {
      let msg: Record<string, any>;
      try {
        msg = JSON.parse(rawBuf.toString('utf8'));
      } catch {
        return;
      }

      const kind = String(msg.type || '');

      if (kind === 'session_init') {
        ctx.sessionId = msg.sessionId ? String(msg.sessionId) : ctx.sessionId;
        ctx.mode = sanitizeMode(msg.mode || ctx.mode);
        ctx.targetApp = sanitizeTargetApp(msg.targetApp || ctx.targetApp);
        ctx.sourceLang = String(msg.sourceLang || ctx.sourceLang);
        ctx.targetLang = String(msg.targetLang || ctx.targetLang);
        ctx.answerLanguage = msg.answerLanguage === 'en' ? 'en' : 'id';
        ctx.voiceId = String(msg.voiceId || ctx.voiceId);
        ctx.targetRole = String(msg.targetRole || ctx.targetRole);
        ctx.deviceHash = msg.deviceHash ? String(msg.deviceHash) : ctx.deviceHash;
        const st = await buildCopilotEntitlementState(userId, ctx.deviceHash);
        sendWsJson(ws, { type: 'session_ready', mode: ctx.mode, state: st });
        return;
      }

      if (kind === 'heartbeat') {
        if (!ctx.sessionId) return;
        const meter = await meterCopilotHeartbeat({
          userId,
          sessionId: ctx.sessionId,
          deltaSeconds: Number(msg.deltaSeconds || 5),
          mode: msg.mode ? sanitizeMode(msg.mode) : ctx.mode,
          deviceHash: ctx.deviceHash,
        });
        sendWsJson(ws, {
          type: 'quota_update',
          dewMinutesRemaining: meter.dewMinutesRemaining,
          warmupSecondsRemaining: meter.warmupSecondsRemaining,
          freeTrialRemainingSeconds: meter.freeTrialRemainingSeconds,
          exhausted: meter.exhausted,
          code: meter.code || null,
        });
        if (meter.exhausted) {
          sendWsJson(ws, { type: 'quota_exhausted', code: meter.code || 'EXHAUSTED' });
        }
        return;
      }

      if (kind === 'interviewer_audio') {
        const reqMode = msg.mode ? sanitizeMode(msg.mode) : ctx.mode;
        let questionText = String(msg.textOverride || '').trim();
        let sttLatencyMs = 0;

        if (!questionText && msg.audioBase64) {
          const stt = await transcribeCopilotAudio({
            audioBase64: String(msg.audioBase64),
            mimeType: msg.mimeType ? String(msg.mimeType) : 'audio/webm',
            language: msg.interviewerLang ? String(msg.interviewerLang) : undefined,
          });
          questionText = stt.text;
          sttLatencyMs = stt.latencyMs;
        }
        if (!questionText) return;

        const cv = await getCachedUserCv(userId);
        const aiTurn = await processInterviewerTurn({
          questionText,
          cvContextSummary: cv?.summaryText,
          includeCvBullets: reqMode === 'interview' || reqMode === 'full_assist',
          answerLanguage: msg.answerLanguage === 'en' ? 'en' : ctx.answerLanguage,
          targetRole: String(msg.targetRole || ctx.targetRole || cv?.headline || ''),
        });

        sendWsJson(ws, {
          type: 'interviewer_transcript',
          turnId: msg.turnId || `turn_${Date.now()}`,
          original: aiTurn.originalQuestion,
          translatedId: aiTurn.translatedQuestionId,
          latencyMs: sttLatencyMs + aiTurn.latencyMs,
        });

        if (reqMode === 'interview' || reqMode === 'full_assist') {
          sendWsJson(ws, {
            type: 'cv_suggestion_bullets',
            turnId: msg.turnId || `turn_${Date.now()}`,
            bullets: aiTurn.bullets,
            model: aiTurn.model,
            latencyMs: aiTurn.latencyMs,
          });
        }
        return;
      }

      if (kind === 'applicant_audio') {
        const reqMode = msg.mode ? sanitizeMode(msg.mode) : ctx.mode;
        let spokenText = String(msg.textOverride || '').trim();
        let sttLatencyMs = 0;

        if (!spokenText && msg.audioBase64) {
          const stt = await transcribeCopilotAudio({
            audioBase64: String(msg.audioBase64),
            mimeType: msg.mimeType ? String(msg.mimeType) : 'audio/webm',
            language: String(msg.sourceLang || ctx.sourceLang || 'id'),
          });
          spokenText = stt.text;
          sttLatencyMs = stt.latencyMs;
        }
        if (!spokenText) return;

        const st = await buildCopilotEntitlementState(userId, ctx.deviceHash);
        const selectedVoice = st.voices.find((v) => v.id === (msg.voiceId || ctx.voiceId));
        const embeddingRef =
          selectedVoice && selectedVoice.unlocked ? selectedVoice.embeddingRef : 'af_heart';
        const dubEnabled =
          msg.dubEnabled !== undefined
            ? Boolean(msg.dubEnabled)
            : reqMode === 'live_dub' || reqMode === 'full_assist';

        const dub = await processApplicantTurn({
          sourceText: spokenText,
          sourceLang: String(msg.sourceLang || ctx.sourceLang || 'id'),
          targetLang: String(msg.targetLang || ctx.targetLang || 'en'),
          embeddingRef,
          synthesizeAudio: dubEnabled,
        });

        sendWsJson(ws, {
          type: 'applicant_transcript',
          turnId: msg.turnId || `app_${Date.now()}`,
          sourceText: dub.sourceText,
          translatedText: dub.translatedText,
          latencyMs: sttLatencyMs + dub.latencyMs,
        });

        if (dubEnabled && dub.translatedText) {
          sendWsJson(ws, {
            type: 'dubbed_audio_chunk',
            turnId: msg.turnId || `app_${Date.now()}`,
            subtitle: dub.translatedText,
            audioBase64: dub.audioBase64 || null,
            audioMimeType: dub.audioMimeType || null,
            ttsProvider: dub.ttsProvider,
            fallbackToBrowser: dub.fallbackToBrowser,
            voiceId: selectedVoice?.id || 'kokoro_af_heart',
          });
        }
      }
    });
  });

  return wss;
}
