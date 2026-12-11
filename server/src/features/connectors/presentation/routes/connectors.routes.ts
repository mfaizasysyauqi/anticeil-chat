import crypto from 'crypto';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { env } from '../../../../core/config/env';
import { getReqUserId, kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { exchangeGitHubOAuthCode, runGitHubMcpAction } from '../../data/repositories/github.service';

function escapeHtmlText(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForInlineScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function resolveAllowedClientOrigin(rawOrigin?: string | null): string {
  const candidate = String(rawOrigin || '').trim().replace(/\/+$/, '');
  if (candidate && env.isAllowedOrigin(candidate)) {
    try {
      return new URL(candidate).origin;
    } catch {}
  }
  return env.oauthRedirectBaseUrl || env.frontendUrl || 'https://app.anticeil.com';
}

function resolveGitHubCallbackUrl(req: FastifyRequest, explicitOrigin?: string | null): string {
  const explicit = (process.env.GITHUB_CALLBACK_URL || '').trim();
  if (explicit) return explicit;
  const originParam = String(explicitOrigin || (req.query as any)?.origin || '').trim().replace(/\/+$/, '');
  if (originParam && env.isAllowedOrigin(originParam)) {
    try {
      const origin = new URL(originParam).origin;
      return `${origin}/api/v1/connectors/github/callback`;
    } catch {}
  }
  const forwardedHost = req.headers?.['x-forwarded-host'] || req.headers?.host;
  if (forwardedHost) {
    const host = String(forwardedHost).split(',')[0].trim();
    const rawProto = String(req.headers?.['x-forwarded-proto'] || '').split(',')[0].trim();
    const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
    const proto = rawProto === 'https' ? 'https' : isLocal ? 'http' : 'https';
    const candidateOrigin = `${proto}://${host}`;
    if (env.isAllowedOrigin(candidateOrigin)) {
      return `${candidateOrigin}/api/v1/connectors/github/callback`;
    }
  }
  return env.github.callbackUrl();
}

async function upsertCommunityGitHubConnector(
  userId: string,
  gh: {
    login: string;
    name?: string;
    avatarUrl?: string;
    htmlUrl?: string;
    bio?: string;
    publicRepos?: number;
  }
) {
  if (!userId || userId === 'default-user') return;
  const key = `community_connectors_${userId}`;
  const list = await kvGet<any[]>(key, []);
  const entry = {
    id: `conn_github_${userId}`,
    platformId: 'github',
    platformName: 'GitHub',
    icon: 'github',
    accountName: gh.login,
    displayName: gh.name || gh.login,
    profileUrl: gh.htmlUrl || `https://github.com/${gh.login}`,
    avatarUrl: gh.avatarUrl || null,
    bio: gh.bio || null,
    publicRepos: gh.publicRepos,
    displayOnProfile: true,
    displayStatus: true,
    verified: true,
    oauthConnected: true,
    connectedAt: new Date().toISOString(),
  };
  const filtered = (Array.isArray(list) ? list : []).filter((c) => c?.platformId !== 'github');
  await kvSet(key, [entry, ...filtered]);
}

async function removeCommunityGitHubConnector(userId: string) {
  if (!userId || userId === 'default-user') return;
  const key = `community_connectors_${userId}`;
  const list = await kvGet<any[]>(key, []);
  if (Array.isArray(list)) {
    await kvSet(
      key,
      list.filter((c) => c?.platformId !== 'github')
    );
  }
}

export const connectorsRoutes: FastifyPluginAsync = async (app) => {
  const prefixes = ['/v1/connectors/github', '/api/v1/connectors/github'];
  const isConfigured = () => Boolean(env.github.clientId() && env.github.clientSecret());

  for (const prefix of prefixes) {
    app.get(`${prefix}/status`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const conn = await kvGet<any>(`github_connector_${userId}`, null);
      return {
        configured: isConfigured(),
        connected: Boolean(conn?.accessToken),
        login: conn?.login || null,
        name: conn?.name || null,
        avatarUrl: conn?.avatarUrl || null,
        profileUrl: conn?.htmlUrl || (conn?.login ? `https://github.com/${conn.login}` : null),
      };
    });

    app.post(`${prefix}/authorize-init`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      if (!isConfigured()) {
        return reply.status(400).send({ error: 'GITHUB_OAUTH_NOT_CONFIGURED', message: 'GitHub OAuth belum dikonfigurasi di server.' });
      }
      const rawOrigin = String(((req as any).body || {})?.origin || req.headers.origin || '').trim();
      const clientOrigin = resolveAllowedClientOrigin(rawOrigin);
      const initTicket = crypto.randomBytes(24).toString('hex');
      await kvSet(`github_oauth_init_${initTicket}`, {
        userId,
        clientOrigin,
        expiresAt: Date.now() + 90_000,
      });
      return {
        ticket: initTicket,
        authorizeUrl: `/api/v1/connectors/github/authorize?ticket=${encodeURIComponent(initTicket)}`,
      };
    });

    app.get(`${prefix}/authorize`, async (req, reply) => {
      const initTicket = String((req.query as any)?.ticket || '').trim();
      let userId = '';
      let clientOrigin = resolveAllowedClientOrigin(String((req.query as any)?.origin || ''));

      if (initTicket) {
        const initKey = `github_oauth_init_${initTicket}`;
        const ticketData = await kvGet<{ userId?: string; clientOrigin?: string; expiresAt?: number } | null>(
          initKey,
          null
        );
        await kvSet(initKey, null);
        if (
          !ticketData?.userId ||
          typeof ticketData.expiresAt !== 'number' ||
          Date.now() > ticketData.expiresAt
        ) {
          return reply
            .status(401)
            .type('text/html')
            .send('<html><body><p>Sesi OAuth GitHub tidak valid atau telah kedaluwarsa.</p></body></html>');
        }
        userId = String(ticketData.userId);
        clientOrigin = resolveAllowedClientOrigin(ticketData.clientOrigin);
      } else {
        const authUserId = getReqUserId(req);
        if (!authUserId || authUserId === 'default-user') {
          return reply
            .status(401)
            .type('text/html')
            .send('<html><body><p>Autentikasi diperlukan untuk menghubungkan GitHub.</p></body></html>');
        }
        userId = authUserId;
      }

      if (!isConfigured()) {
        const errPayload = safeJsonForInlineScript({ type: 'ANTICEIL_GITHUB_ERROR', error: 'GITHUB_OAUTH_NOT_CONFIGURED' });
        const targetOrigin = safeJsonForInlineScript(clientOrigin);
        return reply
          .status(400)
          .type('text/html')
          .send(
            `<html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center;max-width:360px"><h3>GitHub OAuth Belum Dikonfigurasi</h3><p style="color:#a1a1aa;font-size:13px">GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET belum tersedia di server.</p><script>try{new BroadcastChannel('anticeil_github_oauth').postMessage(${errPayload});window.opener?.postMessage(${errPayload},${targetOrigin});}catch(e){}</script></div></body></html>`
          );
      }

      const redirectUri = resolveGitHubCallbackUrl(req, clientOrigin);
      const state = crypto.randomBytes(16).toString('hex');
      await kvSet(`github_oauth_state_${state}`, {
        userId,
        redirectUri,
        clientOrigin,
        createdAt: Date.now(),
        expiresAt: Date.now() + 10 * 60_000,
      });

      const params = new URLSearchParams({
        client_id: env.github.clientId(),
        redirect_uri: redirectUri,
        scope: 'repo read:user user:email',
        state,
      });
      return reply.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
    });

    app.get(`${prefix}/callback`, async (req, reply) => {
      const { code, state, error } = ((req.query as any) || {}) as Record<string, string>;
      const stateKey = state ? `github_oauth_state_${state}` : '';
      const stateData = stateKey
        ? await kvGet<{ userId?: string; redirectUri?: string; clientOrigin?: string; expiresAt?: number } | null>(
            stateKey,
            null
          )
        : null;
      if (stateKey) {
        await kvSet(stateKey, null);
      }
      const targetOrigin = resolveAllowedClientOrigin(stateData?.clientOrigin);
      const targetOriginLiteral = safeJsonForInlineScript(targetOrigin);

      if (error) {
        const errPayload = safeJsonForInlineScript({ type: 'ANTICEIL_GITHUB_ERROR', error: String(error) });
        return reply
          .type('text/html')
          .send(
            `<html><body><script>try{new BroadcastChannel('anticeil_github_oauth').postMessage(${errPayload});window.opener?.postMessage(${errPayload},${targetOriginLiteral});}catch(e){}window.close();</script><p>OAuth dibatalkan: ${escapeHtmlText(String(error))}</p></body></html>`
          );
      }

      if (
        !stateData?.userId ||
        (typeof stateData.expiresAt === 'number' && Date.now() > stateData.expiresAt) ||
        !code ||
        !isConfigured()
      ) {
        return reply
          .status(400)
          .type('text/html')
          .send('<html><body><p>State atau kode OAuth GitHub tidak valid atau telah kedaluwarsa.</p></body></html>');
      }

      const userId = String(stateData.userId);
      const redirectUri = stateData.redirectUri || resolveGitHubCallbackUrl(req, targetOrigin);

      try {
        const gh = await exchangeGitHubOAuthCode(code, redirectUri);
        await kvSet(`github_connector_${userId}`, {
          ...gh,
          connectedAt: new Date().toISOString(),
        });
        await upsertCommunityGitHubConnector(userId, gh);

        const payload = safeJsonForInlineScript({
          type: 'ANTICEIL_GITHUB_CONNECTED',
          userId,
          login: gh.login || '',
          name: gh.name || gh.login || '',
          avatarUrl: gh.avatarUrl || null,
          profileUrl: gh.htmlUrl || `https://github.com/${gh.login || ''}`,
        });

        return reply
          .type('text/html')
          .send(
            `<html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center"><h3>GitHub Terhubung (@${escapeHtmlText(
              String(gh.login || '')
            )})</h3><p style="color:#a1a1aa;font-size:13px">Jendela ini akan tertutup otomatis...</p></div><script>try{const payload=${payload};try{new BroadcastChannel('anticeil_github_oauth').postMessage(payload);}catch(e){}try{window.opener&&window.opener.postMessage(payload,${targetOriginLiteral});}catch(e){}}catch(e){}setTimeout(()=>window.close(),350);</script></body></html>`
          );
      } catch (err: any) {
        const errPayload = safeJsonForInlineScript({
          type: 'ANTICEIL_GITHUB_ERROR',
          error: String(err?.message || 'OAuth Error'),
        });
        return reply
          .status(500)
          .type('text/html')
          .send(
            `<html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center"><h3>Gagal Menghubungkan GitHub</h3><p style="color:#f87171;font-size:13px">${escapeHtmlText(
              String(err?.message || 'Error')
            )}</p></div><script>try{const payload=${errPayload};new BroadcastChannel('anticeil_github_oauth').postMessage(payload);window.opener?.postMessage(payload,${targetOriginLiteral});}catch(e){}</script></body></html>`
          );
      }
    });

    app.delete(prefix, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      await kvSet(`github_connector_${userId}`, null);
      await removeCommunityGitHubConnector(userId);
      return { success: true };
    });

    app.post(`${prefix}/mcp`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = ((req as any).body || {}) as Record<string, any>;
      const conn = await kvGet<any>(`github_connector_${userId}`, null);
      if (!conn?.accessToken) {
        return reply.status(401).send({ error: 'GITHUB_NOT_CONNECTED', message: 'Akun GitHub belum terhubung.' });
      }

      try {
        const data = await runGitHubMcpAction(conn.accessToken, body);
        return reply.send({ success: true, action: body.action || 'list_repos', data });
      } catch (err: any) {
        return reply
          .status(err?.statusCode || 500)
          .send({ error: 'GITHUB_MCP_ERROR', message: err?.message || 'Gagal menjalankan tool GitHub' });
      }
    });
  }
};
