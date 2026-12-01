import bcrypt from 'bcryptjs';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../config/env';
import { dbQuery } from '../../infrastructure/db';
import {
  ensureCoreAuthTables,
  exchangeGithubCode,
  exchangeGoogleCode,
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
  }
};
