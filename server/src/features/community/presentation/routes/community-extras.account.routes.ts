import type { FastifyInstance } from 'fastify';
import { dbQuery, getReqUserId, kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { registerDual } from '../../data/repositories/community-extras.shared';

export function registerAccountRoutes(app: FastifyInstance) {
  registerDual(app, 'get', '/v1/users/me/standing', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    let userRow: any = null;
    let activeBans: any[] = [];
    try {
      const uRows = await dbQuery(
        'SELECT id, status, created FROM "user" WHERE id = $1 LIMIT 1',
        [userId]
      );
      if (uRows && uRows[0]) userRow = uRows[0];
    } catch {}
    if (!userRow) {
      const kvProf = await kvGet<any>(`user_profile_kv_${userId}`, null);
      if (kvProf?.accountStatus) userRow = { id: userId, status: kvProf.accountStatus };
    }

    try {
      const banRows = await dbQuery(
        `SELECT b.id, b.hub_id, b.reason, b.created_at, h.name AS colony_name
         FROM anticeil_community_bans b
         LEFT JOIN anticeil_community_hubs h ON h.id = b.hub_id
         WHERE b.user_id = $1
         ORDER BY b.created_at DESC
         LIMIT 20`,
        [userId]
      );
      activeBans = Array.isArray(banRows) ? banRows : [];
    } catch {
      const kvBansMap = await kvGet<Record<string, any[]>>('colony_bans_kv', {});
      const kvHubs = await kvGet<any[]>('colony_hubs_kv', []);
      for (const [hid, bList] of Object.entries(kvBansMap || {})) {
        for (const b of Array.isArray(bList) ? bList : []) {
          if (b?.userId === userId) {
            const hName = (Array.isArray(kvHubs) ? kvHubs : []).find((h) => h?.id === hid)?.name || hid;
            activeBans.push({
              id: b.id,
              hub_id: hid,
              colony_name: hName,
              reason: b.reason,
              created_at: b.createdAt,
            });
          }
        }
      }
    }

    const tfaStatus = await kvGet<any>(`user_2fa_status_${userId}`, { isEnabled: false });
    const statusStr = String(userRow?.status || 'ACTIVE').toLowerCase();

    let level: 'all_good' | 'limited' | 'very_limited' | 'at_risk' | 'suspended' = 'all_good';
    if (statusStr === 'suspended' || statusStr === 'disabled' || statusStr === 'inactive') {
      level = 'suspended';
    } else if (activeBans.length >= 3) {
      level = 'at_risk';
    } else if (activeBans.length === 2) {
      level = 'very_limited';
    } else if (activeBans.length === 1) {
      level = 'limited';
    }

    return {
      level,
      accountStatus: statusStr,
      twoFactorEnabled: Boolean(tfaStatus?.isEnabled),
      activeBanCount: activeBans.length,
      incidents: activeBans.map((b: any) => ({
        id: b.id,
        colonyId: b.hub_id,
        colonyName: b.colony_name || b.hub_id,
        reason: b.reason || 'Moderasi komunitas',
        createdAt: b.created_at,
      })),
      checkedAt: new Date().toISOString(),
    };
  });

  registerDual(app, 'get', '/v1/users/me/authorized-apps', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const saved = await kvGet<any[]>(`user_authorized_apps_${userId}`, []);
    const list = Array.isArray(saved) ? [...saved] : [];
    const ghConn = await kvGet<any>(`github_connector_${userId}`, null);
    if (ghConn?.accessToken && ghConn?.login && !list.some((a) => a?.id === 'oauth_github')) {
      list.unshift({
        id: 'oauth_github',
        name: 'GitHub OAuth Integration',
        authorizedDate: ghConn.connectedAt
          ? new Date(ghConn.connectedAt).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })
          : 'Aktif',
        icon: '🐙',
        permissionsCount: 3,
        permissionsList: [
          `Baca identitas akun GitHub (@${ghConn.login})`,
          'Baca repositori & commit terkait workspace',
          'Tampilkan tautan GitHub terverifikasi pada profil Anticeil',
        ],
        aboutInfo: `Terhubung sebagai @${ghConn.login} via OAuth 2.0 GitHub resmi.`,
        policiesUrl: 'https://anticeil.com/privacy',
      });
    }
    return list;
  });

  registerDual(app, 'delete', '/v1/users/me/authorized-apps/:appId', async (req, reply) => {
    const { appId } = req.params as { appId: string };
    const userId = getReqUserId(req);
    if (!userId || userId === 'default-user') {
      return reply.status(401).send({ error: 'Unauthorized', message: 'Login diperlukan.' });
    }
    const saved = await kvGet<any[]>(`user_authorized_apps_${userId}`, []);
    const next = (Array.isArray(saved) ? saved : []).filter((a) => a?.id !== appId);
    await kvSet(`user_authorized_apps_${userId}`, next);

    if (appId === 'oauth_github' || appId === 'github') {
      await kvSet(`github_connector_${userId}`, null);
      const conns = await kvGet<any[]>(`community_connectors_${userId}`, []);
      if (Array.isArray(conns)) {
        await kvSet(
          `community_connectors_${userId}`,
          conns.filter((c) => c?.platformId !== 'github')
        );
      }
    }
    return { success: true, id: appId };
  });
}
