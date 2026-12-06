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
} from '../../infrastructure/db';
import { mayarService } from '../billing/mayar.service';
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
  generateWarmupMockTurn,
  processApplicantTurn,
  processInterviewerTurn,
  transcribeCopilotAudio,
} from './copilot-ai.service';

const ALLOWED_MODES = new Set<CopilotMode>(['warm_up', 'interview', 'live_dub', 'full_assist']);
const ALLOWED_TARGET_APPS = new Set<CopilotTargetApp>(['colony_voice', 'google_meet', 'zoom', 'discord']);

function sanitizeMode(raw?: string): CopilotMode {
  const m = String(raw || 'interview').trim().toLowerCase() as CopilotMode;
  return ALLOWED_MODES.has(m) ? m : 'interview';
}

function sanitizeTargetApp(raw?: string): CopilotTargetApp {
  const t = String(raw || 'colony_voice').trim().toLowerCase() as CopilotTargetApp;
  return ALLOWED_TARGET_APPS.has(t) ? t : 'colony_voice';
}

function getMidtransServerConfig() {
  const serverKey = (process.env.AP_MIDTRANS_SERVER_KEY || process.env.MIDTRANS_SERVER_KEY || '').trim();
  const clientKey = (process.env.AP_MIDTRANS_CLIENT_KEY || process.env.VITE_MIDTRANS_CLIENT_KEY || '').trim();
  const isProduction = process.env.AP_MIDTRANS_IS_PRODUCTION === 'true';
  return { serverKey, clientKey, isProduction };
}

export async function copilotRoutes(app: FastifyInstance): Promise<void> {
  void ensureCopilotTables();

  const registerCopilotPrefix = (prefix: string) => {
    // State & entitlement summary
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

    // Required canonical CV parsing endpoints: /api/copilot/parse-cv & /v1/copilot/parse-cv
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

    // Session start / heartbeat / end
    app.post(`${prefix}/v1/copilot/sessions/start`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = (req.body || {}) as {
        mode?: string;
        targetApp?: string;
        deviceHash?: string;
        cvContextSummary?: string;
      };
      const mode = sanitizeMode(body.mode);
      const targetApp = sanitizeTargetApp(body.targetApp);
      const cachedCv = await getCachedUserCv(userId);
      const cvSummary = String(body.cvContextSummary || cachedCv?.summaryText || '').trim();

      const authRes = await authorizeCopilotModeStart({
        userId,
        mode,
        targetApp,
        cvContextSummary: cvSummary,
        deviceHash: body.deviceHash,
      });

      if (!authRes.allowed) {
        const status =
          authRes.code === 'GLOBAL_CIRCUIT_BREAKER'
            ? 503
            : authRes.code === 'VERIFICATION_REQUIRED'
            ? 403
            : 402;
        return reply.status(status).send({
          ok: false,
          code: authRes.code,
          message: authRes.message,
          cooldownUntil: authRes.cooldownUntil || null,
        });
      }

      const state = await buildCopilotEntitlementState(userId, body.deviceHash);
      return reply.send({
        ok: true,
        session: authRes.session,
        isTrial: authRes.isTrial,
        remainingSeconds: authRes.remainingSeconds,
        state,
      });
    });

    app.post(`${prefix}/v1/copilot/sessions/:id/heartbeat`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { id } = (req.params || {}) as { id: string };
      const body = (req.body || {}) as { deltaSeconds?: number; mode?: string; deviceHash?: string };
      const meter = await meterCopilotHeartbeat({
        userId,
        sessionId: id,
        deltaSeconds: Number(body.deltaSeconds || 5),
        mode: body.mode ? sanitizeMode(body.mode) : undefined,
        deviceHash: body.deviceHash,
      });
      return reply.send(meter);
    });

    app.post(`${prefix}/v1/copilot/sessions/:id/end`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { id } = (req.params || {}) as { id: string };
      const session = await getCopilotSession(id);
      if (!session || session.userId !== userId) {
        return reply.status(404).send({ ok: false, message: 'Session not found' });
      }
      session.status = 'ended';
      session.endedAt = new Date().toISOString();
      await upsertCopilotSession(session);
      return reply.send({ ok: true, session });
    });

    // Warm-up local speech + low-cost LLM mock interview turn
    app.post(`${prefix}/v1/copilot/warmup/turn`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = (req.body || {}) as {
        candidateResponse?: string;
        targetRole?: string;
        language?: 'id' | 'en';
        turnIndex?: number;
        deviceHash?: string;
      };
      const state = await buildCopilotEntitlementState(userId, body.deviceHash);
      if (state.wallet.planTier === 'free' && (state.warmupSecondsRemaining ?? 0) <= 0) {
        return reply.status(402).send({
          ok: false,
          code: 'WARMUP_QUOTA_EXHAUSTED',
          message: 'Kuota gratis Warm-up 15 menit hari ini telah habis.',
        });
      }
      const cv = await getCachedUserCv(userId);
      const turn = await generateWarmupMockTurn({
        candidateResponse: body.candidateResponse,
        targetRole: body.targetRole || cv?.headline,
        cvContextSummary: cv?.summaryText,
        language: body.language || 'en',
        turnIndex: Number(body.turnIndex || 0),
      });
      return reply.send({ ok: true, ...turn });
    });

    // REST fallbacks for Interviewer / Applicant turns
    app.post(`${prefix}/v1/copilot/turn/interviewer`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = (req.body || {}) as {
        audioBase64?: string;
        mimeType?: string;
        language?: string;
        text?: string;
        mode?: string;
        answerLanguage?: 'id' | 'en';
        targetRole?: string;
      };
      const mode = sanitizeMode(body.mode);
      let questionText = String(body.text || '').trim();
      if (!questionText && body.audioBase64) {
        const stt = await transcribeCopilotAudio({
          audioBase64: body.audioBase64,
          mimeType: body.mimeType,
          language: body.language,
        });
        questionText = stt.text;
      }
      if (!questionText) {
        return reply.send({ ok: true, empty: true, originalQuestion: '', translatedQuestionId: '', bullets: [] });
      }
      const cv = await getCachedUserCv(userId);
      const res = await processInterviewerTurn({
        questionText,
        cvContextSummary: cv?.summaryText,
        includeCvBullets: mode === 'interview' || mode === 'full_assist',
        answerLanguage: body.answerLanguage || 'id',
        targetRole: body.targetRole || cv?.headline,
      });
      return reply.send({ ok: true, ...res });
    });

    app.post(`${prefix}/v1/copilot/turn/applicant`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = (req.body || {}) as {
        audioBase64?: string;
        mimeType?: string;
        text?: string;
        sourceLang?: string;
        targetLang?: string;
        voiceId?: string;
        dubEnabled?: boolean;
      };
      let sourceText = String(body.text || '').trim();
      if (!sourceText && body.audioBase64) {
        const stt = await transcribeCopilotAudio({
          audioBase64: body.audioBase64,
          mimeType: body.mimeType,
          language: body.sourceLang || 'id',
        });
        sourceText = stt.text;
      }
      if (!sourceText) {
        return reply.send({ ok: true, empty: true, sourceText: '', translatedText: '' });
      }

      const state = await buildCopilotEntitlementState(userId);
      const selectedVoice = state.voices.find((v) => v.id === body.voiceId);
      const embeddingRef =
        selectedVoice && selectedVoice.unlocked ? selectedVoice.embeddingRef : 'af_heart';

      const dub = await processApplicantTurn({
        sourceText,
        sourceLang: body.sourceLang || 'id',
        targetLang: body.targetLang || 'en',
        embeddingRef,
        synthesizeAudio: body.dubEnabled !== false,
      });
      return reply.send({ ok: true, ...dub });
    });

    // Royal custom voice clone management (max 2 slots)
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
      const allowedBaseVoices = new Set(['af_heart', 'af_bella', 'af_sarah', 'am_michael', 'bm_george', 'bm_daniel']);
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

    // Pay-as-you-go Interview Pass / Dew Top-Up Checkout (Mayar QRIS / Midtrans Snap)
    app.post(`${prefix}/v1/copilot/topup/checkout`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = (req.body || {}) as { packId?: string; gateway?: 'mayar' | 'midtrans'; redirectUrl?: string };
      const pack = COPILOT_DEW_PACKS[String(body.packId || '')];
      if (!pack) {
        return reply.status(400).send({ ok: false, message: 'Paket Interview Pass / Dew tidak ditemukan.' });
      }
      const state = await buildCopilotEntitlementState(userId);
      const amountIdr =
        state.paygDiscountPct > 0
          ? Math.round((pack.priceIdr * (100 - state.paygDiscountPct)) / 100)
          : pack.priceIdr;

      const orderId = `COPDEW-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const profile = await getDbUserProfile(userId);
      const userName = profile?.name || 'Anticeil Member';
      const userEmail = profile?.email || `${userId}@anticeil.local`;
      const gateway = body.gateway === 'midtrans' ? 'midtrans' : 'mayar';

      if (gateway === 'mayar') {
        if (!mayarService.isConfigured()) {
          return reply.send({ ok: false, configured: false, gateway: 'mayar', orderId, message: 'Mayar gateway belum dikonfigurasi.' });
        }
        const redirectUrl = resolveAllowedRedirectUrl(
          body.redirectUrl,
          `/?copilotTopupOrder=${encodeURIComponent(orderId)}`
        );
        const link = await mayarService.createPaymentLink({
          name: userName,
          email: userEmail,
          amount: amountIdr,
          redirectUrl,
          description: `${pack.name} (${orderId})`,
        });
        await kvSet(`copilot_topup_order_${orderId}`, {
          orderId,
          userId,
          packId: pack.id,
          dewAmount: pack.dewAmount,
          amountIdr,
          gateway: 'mayar',
          paymentId: link.id,
          status: 'pending',
          createdAt: new Date().toISOString(),
        });
        return reply.send({
          ok: true,
          configured: true,
          gateway: 'mayar',
          orderId,
          paymentId: link.id,
          paymentUrl: link.link,
          amountIdr,
          dewAmount: pack.dewAmount,
        });
      }

      const mt = getMidtransServerConfig();
      if (!mt.serverKey) {
        return reply.send({ ok: false, configured: false, gateway: 'midtrans', orderId, message: 'Midtrans gateway belum dikonfigurasi.' });
      }
      const endpoint = mt.isProduction
        ? 'https://app.midtrans.com/snap/v1/transactions'
        : 'https://app.sandbox.midtrans.com/snap/v1/transactions';
      const snapRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${Buffer.from(`${mt.serverKey}:`).toString('base64')}`,
        },
        body: JSON.stringify({
          transaction_details: { order_id: orderId, gross_amount: amountIdr },
          item_details: [{ id: pack.id, price: amountIdr, quantity: 1, name: pack.name.slice(0, 50) }],
          customer_details: { first_name: userName, email: userEmail },
        }),
      });
      const snapData = (await snapRes.json()) as any;
      if (!snapRes.ok || !snapData?.token) {
        return reply.status(502).send({
          ok: false,
          configured: true,
          gateway: 'midtrans',
          message: snapData?.error_messages?.[0] || 'Gagal membuat transaksi Midtrans',
        });
      }
      await kvSet(`copilot_topup_order_${orderId}`, {
        orderId,
        userId,
        packId: pack.id,
        dewAmount: pack.dewAmount,
        amountIdr,
        gateway: 'midtrans',
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      return reply.send({
        ok: true,
        configured: true,
        gateway: 'midtrans',
        orderId,
        snapToken: snapData.token,
        clientKey: mt.clientKey,
        paymentUrl: snapData.redirect_url || '',
        amountIdr,
        dewAmount: pack.dewAmount,
      });
    });

    app.post(`${prefix}/v1/copilot/topup/verify`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = (req.body || {}) as { orderId?: string; paymentId?: string };
      const orderId = String(body.orderId || '').trim();
      if (!orderId) {
        return reply.status(400).send({ ok: false, message: 'orderId wajib disertakan' });
      }
      const orderRec = await kvGet<any>(`copilot_topup_order_${orderId}`, null);
      if (!orderRec || orderRec.userId !== userId) {
        return reply.status(404).send({ ok: false, message: 'Transaksi top-up tidak ditemukan.' });
      }
      const credited = await kvGet<any>(`copilot_topup_credited_${orderId}`, null);
      if (credited) {
        const state = await buildCopilotEntitlementState(userId);
        return reply.send({ ok: true, status: 'settlement', dewGranted: credited.dewAmount, state });
      }

      let isPaid = false;
      if (orderRec.gateway === 'mayar') {
        const pid = String(body.paymentId || orderRec.paymentId || '').trim();
        if (pid && mayarService.isConfigured()) {
          const st = await mayarService.getPaymentStatus(pid);
          isPaid = st.isPaid;
        }
      } else if (orderRec.gateway === 'midtrans') {
        const mt = getMidtransServerConfig();
        if (mt.serverKey) {
          const url = mt.isProduction
            ? `https://api.midtrans.com/v2/${encodeURIComponent(orderId)}/status`
            : `https://api.sandbox.midtrans.com/v2/${encodeURIComponent(orderId)}/status`;
          const stRes = await fetch(url, {
            headers: { Authorization: `Basic ${Buffer.from(`${mt.serverKey}:`).toString('base64')}` },
          });
          const stJson = (await stRes.json()) as any;
          const tx = String(stJson?.transaction_status || '').toLowerCase();
          isPaid = tx === 'settlement' || tx === 'capture';
        }
      }

      if (!isPaid) {
        return reply.send({ ok: false, status: 'pending', message: 'Pembayaran belum selesai.' });
      }

      await creditCopilotDewSeconds(userId, Number(orderRec.dewAmount || 0));
      await kvSet(`copilot_topup_credited_${orderId}`, {
        dewAmount: Number(orderRec.dewAmount || 0),
        creditedAt: new Date().toISOString(),
      });
      const state = await buildCopilotEntitlementState(userId);
      return reply.send({
        ok: true,
        status: 'settlement',
        dewGranted: Number(orderRec.dewAmount || 0),
        state,
      });
    });
  };

  registerCopilotPrefix('');
  registerCopilotPrefix('/api');
}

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
