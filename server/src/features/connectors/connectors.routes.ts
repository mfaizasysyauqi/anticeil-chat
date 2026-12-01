import crypto from 'crypto';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { env } from '../../config/env';
import { getReqUserId, kvGet, kvSet } from '../../infrastructure/db';
import { exchangeGitHubOAuthCode, runGitHubMcpAction } from './github.service';

function resolveGitHubCallbackUrl(req: FastifyRequest): string {
  const explicit = (process.env.GITHUB_CALLBACK_URL || '').trim();
  if (explicit) return explicit;
  const originParam = String((req.query as any)?.origin || '').trim().replace(/\/+$/, '');
  if (originParam && /^https?:\/\//i.test(originParam)) {
    return `${originParam}/api/v1/connectors/github/callback`;
  }
  const forwardedHost = req.headers?.['x-forwarded-host'] || req.headers?.host;
  if (forwardedHost) {
    const host = String(forwardedHost).split(',')[0].trim();
    const rawProto = String(req.headers?.['x-forwarded-proto'] || '').split(',')[0].trim();
    const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
    const proto = rawProto === 'https' ? 'https' : isLocal ? 'http' : 'https';
    return `${proto}://${host}/api/v1/connectors/github/callback`;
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
    app.get(`${prefix}/status`, async (req) => {
      const userId = String((req.query as any)?.userId || getReqUserId(req));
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

    app.get(`${prefix}/authorize`, async (req, reply) => {
      if (!isConfigured()) {
        return reply
          .status(400)
          .type('text/html')
          .send(
            `<html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center;max-width:360px"><h3>GitHub OAuth Belum Dikonfigurasi</h3><p style="color:#a1a1aa;font-size:13px">GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET belum tersedia di server.</p><script>try{new BroadcastChannel('anticeil_github_oauth').postMessage({type:'ANTICEIL_GITHUB_ERROR',error:'GITHUB_OAUTH_NOT_CONFIGURED'});window.opener?.postMessage({type:'ANTICEIL_GITHUB_ERROR',error:'GITHUB_OAUTH_NOT_CONFIGURED'},'*');}catch(e){}</script></div></body></html>`
          );
      }
      const userId = String((req.query as any)?.userId || getReqUserId(req));
      const redirectUri = resolveGitHubCallbackUrl(req);
      const state = crypto.randomBytes(16).toString('hex');
      await kvSet(`github_oauth_state_${state}`, { userId, redirectUri, createdAt: Date.now() });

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
      if (error) {
        return reply
          .type('text/html')
          .send(
            `<html><body><script>try{new BroadcastChannel('anticeil_github_oauth').postMessage({type:'ANTICEIL_GITHUB_ERROR',error:${JSON.stringify(
              String(error)
            )}});window.opener?.postMessage({type:'ANTICEIL_GITHUB_ERROR',error:${JSON.stringify(
              String(error)
            )}},'*');}catch(e){}window.close();</script><p>OAuth dibatalkan: ${String(error)}</p></body></html>`
          );
      }

      const stateData = state
        ? await kvGet<{ userId?: string; redirectUri?: string }>(`github_oauth_state_${state}`, {})
        : {};
      const userId = stateData?.userId || getReqUserId(req) || 'default-user';
      const redirectUri = stateData?.redirectUri || resolveGitHubCallbackUrl(req);
      if (state) await kvSet(`github_oauth_state_${state}`, null);

      if (!code || !isConfigured()) {
        return reply.status(400).type('text/html').send('<html><body><p>Kode OAuth tidak valid.</p></body></html>');
      }

      try {
        const gh = await exchangeGitHubOAuthCode(code, redirectUri);
        await kvSet(`github_connector_${userId}`, {
          ...gh,
          connectedAt: new Date().toISOString(),
        });
        await upsertCommunityGitHubConnector(userId, gh);

        const payload = JSON.stringify({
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
            `<html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center"><h3>GitHub Terhubung (@${String(
              gh.login || ''
            )})</h3><p style="color:#a1a1aa;font-size:13px">Jendela ini akan tertutup otomatis...</p></div><script>try{const payload=${payload};try{new BroadcastChannel('anticeil_github_oauth').postMessage(payload);}catch(e){}try{window.opener&&window.opener.postMessage(payload,'*');}catch(e){}}catch(e){}setTimeout(()=>window.close(),350);</script></body></html>`
          );
      } catch (err: any) {
        const errMsg = JSON.stringify(String(err?.message || 'OAuth Error'));
        return reply
          .status(500)
          .type('text/html')
          .send(
            `<html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center"><h3>Gagal Menghubungkan GitHub</h3><p style="color:#f87171;font-size:13px">${String(
              err?.message || 'Error'
            )}</p></div><script>try{const payload={type:'ANTICEIL_GITHUB_ERROR',error:${errMsg}};new BroadcastChannel('anticeil_github_oauth').postMessage(payload);window.opener?.postMessage(payload,'*');}catch(e){}</script></body></html>`
          );
      }
    });

    app.delete(prefix, async (req) => {
      const userId = String((req.query as any)?.userId || getReqUserId(req));
      await kvSet(`github_connector_${userId}`, null);
      await removeCommunityGitHubConnector(userId);
      return { success: true };
    });

    app.post(`${prefix}/mcp`, async (req, reply) => {
      const body = ((req as any).body || {}) as Record<string, any>;
      const userId = String(body.userId || getReqUserId(req));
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
