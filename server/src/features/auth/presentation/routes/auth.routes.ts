import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../../../core/config/env';
import {
  dbQuery,
  decodePrincipalFromHeader,
  getDbUserProfile,
  getPersonalProjectId,
  getReqUserId,
  kvGet,
  kvSet,
  requireAuthUserId,
  signPrincipalToken,
} from '../../../../core/infrastructure/db';
import {
  ensureCoreAuthTables,
  exchangeGithubCode,
  exchangeGoogleCode,
  generateApId,
  provisionAndIssueSession,
} from '../../data/repositories/auth.service';

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function constantTimeHexMatch(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

function validateOAuthRedirectUri(raw?: string | null): string | null {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  try {
    const parsed = new URL(clean);
    if (!env.isAllowedOrigin(parsed.origin)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export const authRoutes: FastifyPluginAsync = async (app) => {
  const prefixes = ['/v1/authn', '/api/v1/authn', '/v1/authentication', '/api/v1/authentication'];

  for (const prefix of prefixes) {
    app.get(`${prefix}/federated/login`, async (req, reply) => {
      const { providerName = 'google', redirectUri } = ((req.query as any) || {}) as Record<string, string>;
      const checkedRedirect = validateOAuthRedirectUri(redirectUri);
      if (checkedRedirect === null) {
        return reply.status(400).send({ message: 'Invalid redirectUri origin' });
      }
      const resolvedRedirect = checkedRedirect || env.google.redirectUri();

      if (providerName === 'github') {
        const clientId = env.github.clientId();
        if (!clientId) {
          return reply.status(400).send({ message: 'GitHub OAuth not configured' });
        }
        const url = new URL('https://github.com/login/oauth/authorize');
        url.searchParams.set('client_id', clientId);
        url.searchParams.set('redirect_uri', resolvedRedirect);
        url.searchParams.set('scope', 'read:user user:email');
        return { loginUrl: url.toString() };
      }

      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.searchParams.set('client_id', env.google.clientId());
      url.searchParams.set('redirect_uri', resolvedRedirect);
      url.searchParams.set('scope', 'email profile');
      url.searchParams.set('response_type', 'code');
      return { loginUrl: url.toString() };
    });

    app.post(`${prefix}/federated/claim`, async (req, reply) => {
      const { providerName = 'google', code, redirectUri } = ((req as any).body || {}) as Record<string, string>;
      if (!code) {
        return reply.status(400).send({ message: 'Authorization code is required' });
      }
      const checkedRedirect = validateOAuthRedirectUri(redirectUri);
      if (checkedRedirect === null) {
        return reply.status(400).send({ message: 'Invalid redirectUri origin' });
      }

      try {
        const profile =
          providerName === 'github'
            ? await exchangeGithubCode(code)
            : await exchangeGoogleCode(code, checkedRedirect || undefined);

        const session = await provisionAndIssueSession({
          email: profile.email,
          firstName: profile.firstName,
          lastName: profile.lastName,
          imageUrl: profile.imageUrl,
          provider: providerName === 'github' ? 'GITHUB' : 'GOOGLE',
        });
        return reply.send(session);
      } catch (err: any) {
        req.log.error({ err, providerName }, '[Auth] Federated claim failed');
        return reply.status(401).send({
          message: err?.message || 'Federated authentication claim failed',
        });
      }
    });

    app.post(`${prefix}/sign-in`, async (req, reply) => {
      await ensureCoreAuthTables();
      const { email, password } = ((req as any).body || {}) as { email?: string; password?: string };
      if (!email || !password) {
        return reply.status(400).send({ message: 'Email dan password wajib diisi' });
      }
      const rows = await dbQuery<any>(
        'SELECT * FROM "user_identity" WHERE LOWER(email) = LOWER($1) LIMIT 1',
        [email.trim()]
      );
      const identity = rows[0];
      if (!identity || !identity.password) {
        return reply.status(401).send({ message: 'Email atau password salah' });
      }
      const valid = identity.password.startsWith('$2')
        ? await bcrypt.compare(password, identity.password)
        : false;
      if (!valid) {
        return reply.status(401).send({ message: 'Email atau password salah' });
      }

      const session = await provisionAndIssueSession({
        email: identity.email,
        firstName: identity.firstName,
        lastName: identity.lastName,
        imageUrl: identity.imageUrl,
        provider: identity.provider || 'EMAIL',
      });
      return reply.send(session);
    });

    app.post(`${prefix}/sign-up`, async (req, reply) => {
      await ensureCoreAuthTables();
      const { email, password, firstName = 'User', lastName = 'Anticeil' } = ((req as any).body || {}) as Record<
        string,
        string
      >;
      if (!email || !password || password.length < 6) {
        return reply.status(400).send({ message: 'Email valid dan password minimal 6 karakter wajib diisi' });
      }
      const existing = await dbQuery<{ id: string }>(
        'SELECT id FROM "user_identity" WHERE LOWER(email) = LOWER($1) LIMIT 1',
        [email.trim()]
      );
      if (existing.length > 0) {
        return reply.status(409).send({ message: 'Email sudah terdaftar' });
      }
      const passwordHash = await bcrypt.hash(password, 10);
      const session = await provisionAndIssueSession({
        email,
        firstName,
        lastName,
        provider: 'EMAIL',
        passwordHash,
      });
      return reply.send(session);
    });

    app.post(`${prefix}/qr/ticket`, async () => {
      const ticketId = `atc_qr_${generateApId(18)}`;
      const pollSecret = crypto.randomBytes(24).toString('hex');
      const pollSecretHash = sha256Hex(pollSecret);
      const expiresAt = new Date(Date.now() + 120_000).toISOString();
      await kvSet(`qr_auth_ticket_${ticketId}`, {
        ticketId,
        pollSecretHash,
        status: 'pending',
        expiresAt,
        createdAt: new Date().toISOString(),
      });
      return { ticketId, pollSecret, expiresAt, ttlSeconds: 120 };
    });

    app.get(`${prefix}/qr/ticket/:ticketId`, async (req, reply) => {
      const { ticketId } = req.params as { ticketId: string };
      const key = `qr_auth_ticket_${ticketId}`;
      const ticket = await kvGet<any>(key, null);
      if (!ticket) {
        return reply.status(404).send({ status: 'not_found', message: 'Tiket QR tidak ditemukan' });
      }
      const expMs = new Date(ticket.expiresAt || 0).getTime();
      if (!Number.isNaN(expMs) && Date.now() > expMs) {
        await kvSet(key, null);
        return { status: 'expired' };
      }

      const incomingSecret = String(
        (req.query as any)?.pollSecret || req.headers?.['x-qr-poll-secret'] || ''
      ).trim();
      const expectedHash = String(ticket.pollSecretHash || '');
      if (!expectedHash || !incomingSecret || !constantTimeHexMatch(sha256Hex(incomingSecret), expectedHash)) {
        return reply.status(403).send({ status: 'forbidden', message: 'Secret polling tiket tidak valid' });
      }

      if (ticket.status === 'authorized' && ticket.token && ticket.user) {
        // Single-use claim: invalidate ticket immediately once retrieved by the polling client.
        await kvSet(key, null);
        return { status: 'authorized', token: ticket.token, user: ticket.user };
      }
      return { status: ticket.status || 'pending', expiresAt: ticket.expiresAt };
    });

    app.post(`${prefix}/qr/authorize`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const principal = decodePrincipalFromHeader(req);
      const { ticketId } = ((req as any).body || {}) as { ticketId?: string };
      if (!ticketId) {
        return reply.status(400).send({ message: 'ticketId wajib diisi' });
      }
      const key = `qr_auth_ticket_${ticketId}`;
      const ticket = await kvGet<any>(key, null);
      if (!ticket) {
        return reply.status(404).send({ message: 'Tiket QR tidak valid atau tidak ditemukan' });
      }
      if (ticket.status !== 'pending') {
        return reply.status(409).send({ message: 'Tiket QR sudah digunakan atau tidak lagi menunggu otorisasi' });
      }
      const expMs = new Date(ticket.expiresAt || 0).getTime();
      if (!Number.isNaN(expMs) && Date.now() > expMs) {
        await kvSet(key, null);
        return reply.status(410).send({ message: 'Kode QR sudah kedaluwarsa. Muat ulang kode QR di desktop.' });
      }

      const profile = (await getDbUserProfile(userId)) as Record<string, any> | null;
      let issuedToken = '';
      let issuedUser: any = null;

      if (profile?.email) {
        const session = await provisionAndIssueSession({
          email: profile.email,
          firstName: profile.firstName || profile.name || profile.username || 'User',
          lastName: profile.lastName || '',
          imageUrl: profile.imageUrl || null,
          provider: 'QR_AUTH',
        });
        issuedToken = session.token;
        issuedUser = session;
      } else {
        const displayName =
          String(principal?.name || principal?.firstName || principal?.email?.split('@')[0] || 'Pengguna Anticeil');
        const projectId = await getPersonalProjectId(principal?.platform?.id);
        issuedToken = signPrincipalToken({
          id: userId,
          type: principal?.type || 'USER',
          email: principal?.email || `${userId}@anticeil.local`,
          name: displayName,
          platform: principal?.platform,
          projectId: projectId || undefined,
          tokenVersion: principal?.tokenVersion,
        });
        issuedUser = {
          id: userId,
          email: principal?.email || `${userId}@anticeil.local`,
          firstName: principal?.firstName || displayName,
          lastName: principal?.lastName || '',
          name: displayName,
          imageUrl: principal?.imageUrl || null,
          token: issuedToken,
        };
      }

      const authorizedRecord = {
        ...ticket,
        status: 'authorized',
        authorizedBy: userId,
        authorizedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30_000).toISOString(),
        token: issuedToken,
        user: issuedUser,
      };
      await kvSet(key, authorizedRecord);

      return { success: true, ticketId };
    });
  }
};
