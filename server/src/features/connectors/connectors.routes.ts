import crypto from 'crypto';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../config/env';
import { getReqUserId, kvGet, kvSet } from '../../infrastructure/db';
import { exchangeGitHubOAuthCode, runGitHubMcpAction } from './github.service';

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
      };
    });

    app.get(`${prefix}/authorize`, async (req, reply) => {
      if (!isConfigured()) {
        return reply
          .status(400)
          .send({ error: 'GITHUB_OAUTH_NOT_CONFIGURED', message: 'GITHUB_CLIENT_ID / SECRET belum dikonfigurasi.' });
      }
      const userId = String((req.query as any)?.userId || getReqUserId(req));
      const state = crypto.randomBytes(16).toString('hex');
      await kvSet(`github_oauth_state_${state}`, { userId, createdAt: Date.now() });

      const params = new URLSearchParams({
        client_id: env.github.clientId(),
        redirect_uri: env.github.callbackUrl(),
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
            `<html><body><script>window.opener?.postMessage({type:'ANTICEIL_GITHUB_ERROR',error:${JSON.stringify(
              String(error)
            )}},'*');window.close();</script><p>OAuth dibatalkan: ${String(error)}</p></body></html>`
          );
      }

      const stateData = state ? await kvGet<{ userId?: string }>(`github_oauth_state_${state}`, {}) : {};
      const userId = stateData?.userId || 'default-user';
      if (state) await kvSet(`github_oauth_state_${state}`, null);

      if (!code || !isConfigured()) {
        return reply.status(400).type('text/html').send('<html><body><p>Kode OAuth tidak valid.</p></body></html>');
      }

      try {
        const gh = await exchangeGitHubOAuthCode(code);
        await kvSet(`github_connector_${userId}`, {
          ...gh,
          connectedAt: new Date().toISOString(),
        });
        return reply
          .type('text/html')
          .send(
            `<html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center"><h3>GitHub Terhubung (@${String(
              gh.login || ''
            )})</h3><p>Jendela ini akan tertutup otomatis...</p></div><script>try{window.opener&&window.opener.postMessage({type:'ANTICEIL_GITHUB_CONNECTED',login:${JSON.stringify(
              gh.login || ''
            )}},'*');}catch(e){}setTimeout(()=>window.close(),400);</script></body></html>`
          );
      } catch (err: any) {
        return reply
          .status(500)
          .type('text/html')
          .send(`<html><body><p>Gagal menghubungkan GitHub: ${String(err?.message || 'Error')}</p></body></html>`);
      }
    });

    app.delete(prefix, async (req) => {
      const userId = String((req.query as any)?.userId || getReqUserId(req));
      await kvSet(`github_connector_${userId}`, null);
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
