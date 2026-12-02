import bcrypt from 'bcryptjs';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../config/env';
import {
  dbQuery,
  decodePrincipalFromHeader,
  getDbUserProfile,
  getReqUserId,
  kvGet,
  kvSet,
  signPrincipalToken,
} from '../../infrastructure/db';
import {
  ensureCoreAuthTables,
  exchangeGithubCode,
  exchangeGoogleCode,
  generateApId,
  provisionAndIssueSession,
} from './auth.service';

export const authRoutes: FastifyPluginAsync = async (app) => {
  const prefixes = ['/v1/authn', '/api/v1/authn', '/v1/authentication', '/api/v1/authentication'];

  for (const prefix of prefixes) {
    app.get(`${prefix}/federated/login`, async (req, reply) => {
      const { providerName = 'google', redirectUri } = ((req.query as any) || {}) as Record<string, string>;
      const resolvedRedirect = redirectUri || env.google.redirectUri();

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

      try {
        const profile =
          providerName === 'github'
            ? await exchangeGithubCode(code)
            : await exchangeGoogleCode(code, redirectUri);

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
      const expiresAt = new Date(Date.now() + 120_000).toISOString();
      await kvSet(`qr_auth_ticket_${ticketId}`, {
        ticketId,
        status: 'pending',
        expiresAt,
        createdAt: new Date().toISOString(),
      });
      return { ticketId, expiresAt, ttlSeconds: 120 };
    });

    app.get(`${prefix}/qr/ticket/:ticketId`, async (req, reply) => {
      const { ticketId } = req.params as { ticketId: string };
      const ticket = await kvGet<any>(`qr_auth_ticket_${ticketId}`, null);
      if (!ticket) {
        return reply.status(404).send({ status: 'not_found', message: 'Tiket QR tidak ditemukan' });
      }
      if (ticket.status === 'authorized' && ticket.token && ticket.user) {
        return { status: 'authorized', token: ticket.token, user: ticket.user };
      }
      const expMs = new Date(ticket.expiresAt || 0).getTime();
      if (!Number.isNaN(expMs) && Date.now() > expMs) {
        return { status: 'expired' };
      }
      return { status: ticket.status || 'pending', expiresAt: ticket.expiresAt };
    });

    app.post(`${prefix}/qr/authorize`, async (req, reply) => {
      const userId = getReqUserId(req);
      const principal = decodePrincipalFromHeader(req);
      if (!userId || userId === 'default-user') {
        return reply.status(401).send({ message: 'Silakan login terlebih dahulu di perangkat ini untuk mengotorisasi QR.' });
      }
      const { ticketId } = ((req as any).body || {}) as { ticketId?: string };
      if (!ticketId) {
        return reply.status(400).send({ message: 'ticketId wajib diisi' });
      }
      const key = `qr_auth_ticket_${ticketId}`;
      const ticket = await kvGet<any>(key, null);
      if (!ticket) {
        return reply.status(404).send({ message: 'Tiket QR tidak valid atau tidak ditemukan' });
      }
      const expMs = new Date(ticket.expiresAt || 0).getTime();
      if (!Number.isNaN(expMs) && Date.now() > expMs) {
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
        issuedToken = signPrincipalToken({
          id: userId,
          type: principal?.type || 'USER',
          email: principal?.email || `${userId}@anticeil.local`,
          name: displayName,
          platform: principal?.platform,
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
        expiresAt: new Date(Date.now() + 15_000).toISOString(),
        token: issuedToken,
        user: issuedUser,
      };
      await kvSet(key, authorizedRecord);

      const io = (app as any).io;
      if (io && typeof io.emit === 'function') {
        io.emit(`qr:authorized:${ticketId}`, { ticketId, token: issuedToken, user: issuedUser });
        io.emit('qr:login_authorized', { ticketId, token: issuedToken, user: issuedUser });
      }

      return { success: true, ticketId, token: issuedToken, user: issuedUser };
    });
  }
};
