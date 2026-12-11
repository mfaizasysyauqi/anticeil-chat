import type { FastifyInstance } from 'fastify';
import { dbQuery, getDbUserProfile, kvGet } from '../../../../core/infrastructure/db';
import { getUserPrivacyAndActivitySettings } from '../../../users/data/repositories/permissions.service';
import { registerDual } from '../../data/repositories/community-extras.shared';

export function registerWidgetRoutes(app: FastifyInstance) {
  const buildWidgetPayload = async (id: string) => {
    let h: any = null;
    try {
      const hubRows = await dbQuery(
        `SELECT id, name, invite_code, custom_invite_vanity, engagement_settings
         FROM anticeil_community_hubs WHERE id = $1 LIMIT 1`,
        [id]
      );
      if (hubRows?.[0]) h = hubRows[0];
    } catch {}

    if (!h) {
      const kvHubs = await kvGet<any[]>('colony_hubs_kv', []);
      const mem = (Array.isArray(kvHubs) ? kvHubs : []).find((item) => item?.id === id);
      if (mem) {
        h = {
          id: mem.id,
          name: mem.name,
          invite_code: mem.inviteCode || null,
          custom_invite_vanity: mem.customInviteVanity || null,
          engagement_settings: mem.engagementSettings || {},
        };
      }
    }
    if (!h) return null;

    let eng: any = {};
    try {
      eng =
        typeof h.engagement_settings === 'string'
          ? JSON.parse(h.engagement_settings)
          : h.engagement_settings || {};
    } catch {}
    if (!eng.widgetEnabled) {
      return { disabled: true, name: h.name };
    }

    let chRows: any[] = [];
    let memberIds: string[] = [];
    try {
      chRows = await dbQuery(
        `SELECT id, name, type, user_limit
         FROM anticeil_community_channels
         WHERE hub_id = $1 AND (is_private = false OR is_private IS NULL) AND (is_direct_message = false OR is_direct_message IS NULL)
         ORDER BY created_at ASC LIMIT 25`,
        [id]
      );
      const memRows = await dbQuery(
        'SELECT DISTINCT user_id FROM anticeil_community_members WHERE hub_id = $1',
        [id]
      );
      memberIds = (memRows || []).map((r: any) => String(r.user_id || '')).filter(Boolean);
    } catch {
      const kvChans = await kvGet<any[]>('colony_channels_kv', []);
      chRows = (Array.isArray(kvChans) ? kvChans : [])
        .filter((c) => (c?.hubId === id || c?.colonyId === id) && !c?.isPrivate && !c?.isDirectMessage)
        .slice(0, 25);
      const kvMem = await kvGet<Record<string, Record<string, string>>>('colony_members_kv', {});
      memberIds = Object.keys(kvMem?.[id] || {});
    }

    const presenceMap = await kvGet<Record<string, { status?: string }>>('user_presence_map_kv', {});
    const onlineMembers = memberIds.filter((uid) => {
      const st = presenceMap?.[uid]?.status;
      return !st || (st !== 'offline' && st !== 'invisible');
    });
    const presenceCount = onlineMembers.length;

    const code = h.custom_invite_vanity || h.invite_code || null;
    return {
      id: h.id,
      name: h.name,
      instant_invite: code ? `/invite/${code}` : null,
      presence_count: presenceCount,
      total_members: memberIds.length,
      channels: (chRows || []).map((c: any, i: number) => ({
        id: c.id,
        name: c.name,
        type: c.type || 'text',
        position: i,
      })),
    };
  };

  const widgetJsonHandler = async (req: any, reply: any) => {
    const { id } = req.params as { id: string };
    const data = await buildWidgetPayload(id);
    if (!data) return reply.status(404).send({ error: 'Colony not found' });
    if ((data as any).disabled) return reply.status(403).send({ error: 'Widget Disabled' });
    return data;
  };
  registerDual(app, 'get', '/v1/colonies/:id/widget.json', widgetJsonHandler);
  registerDual(app, 'get', '/v1/colony/colonies/:id/widget.json', widgetJsonHandler);
  app.get('/api/guilds/:id/widget.json', widgetJsonHandler);

  const activityFeedHandler = async (req: any, reply: any) => {
    const { id } = req.params as { id: string };
    let eng: any = {};
    let memberIds: Array<{ id: string; name?: string; avatar?: string | null }> = [];
    let hubFound = false;

    try {
      const hubRows = await dbQuery(
        'SELECT id, owner_id, engagement_settings FROM anticeil_community_hubs WHERE id = $1 LIMIT 1',
        [id]
      );
      if (hubRows?.[0]) {
        hubFound = true;
        const raw = hubRows[0].engagement_settings;
        eng = typeof raw === 'string' ? JSON.parse(raw) : raw || {};
        if (eng.activityFeedEnabled === false) {
          return { enabled: false, colonyId: id, items: [] };
        }
        const mRows = await dbQuery(
          `SELECT m.user_id,
              COALESCE(NULLIF(TRIM(CONCAT(ui."firstName", ' ', ui."lastName")), ''), ui.email, 'Anggota') AS display_name,
              ui."imageUrl" AS avatar
           FROM anticeil_community_members m
           LEFT JOIN "user" u ON u.id = m.user_id
           LEFT JOIN "user_identity" ui ON ui.id = u."identityId"
           WHERE m.hub_id = $1`,
          [id]
        );
        memberIds = (mRows || []).map((r: any) => ({
          id: String(r.user_id),
          name: r.display_name || 'Anggota',
          avatar: r.avatar || null,
        }));
      }
    } catch {}

    if (!hubFound) {
      const kvHubs = await kvGet<any[]>('colony_hubs_kv', []);
      const memHub = (Array.isArray(kvHubs) ? kvHubs : []).find((h) => h?.id === id);
      if (!memHub) {
        return reply.status(404).send({ error: 'Colony not found', enabled: false, items: [] });
      }
      eng = memHub.engagementSettings || {};
      if (eng.activityFeedEnabled === false) {
        return { enabled: false, colonyId: id, items: [] };
      }
      const kvMem = await kvGet<Record<string, Record<string, string>>>('colony_members_kv', {});
      const uids = new Set<string>(Object.keys(kvMem?.[id] || {}));
      if (memHub.ownerId) uids.add(String(memHub.ownerId));
      memberIds = Array.from(uids).map((uid) => ({ id: uid }));
    }

    const totalMembers = Math.max(memberIds.length, 1);
    const items: any[] = [];
    for (const member of memberIds.slice(0, 60)) {
      const uid = member.id;
      if (!uid || uid === 'default-user') continue;
      const liveAct = await kvGet<any>(`community_user_activity_${uid}`, null);
      if (!liveAct || liveAct.hiddenByPrivacy || !liveAct.title) continue;

      const { privacy, activityPrivacy } = await getUserPrivacyAndActivitySettings(uid);
      if (activityPrivacy.shareMyActivity === false || privacy.showProfileActivity === false) continue;
      const explicitColony = activityPrivacy.colonyPrivacyMap?.[id];
      if (explicitColony === false) continue;
      if (explicitColony !== true) {
        if (activityPrivacy.shareServerScope === 'none') continue;
        if (activityPrivacy.shareServerScope === 'small' && totalMembers > 200) continue;
      }

      const dbProf = member.name ? null : await getDbUserProfile(uid).catch(() => null);
      items.push({
        userId: uid,
        userName: member.name || dbProf?.name || 'Anggota',
        userAvatar: member.avatar || (dbProf as any)?.avatar || null,
        appId: liveAct.appId || null,
        title: String(liveAct.title),
        subtitle: String(liveAct.subtitle || ''),
        icon: String(liveAct.icon || '🎮'),
        type: String(liveAct.type || 'app'),
        startedAt: liveAct.startedAt || null,
      });
    }

    items.sort((a, b) => String(b.startedAt || '').localeCompare(String(a.startedAt || '')));
    return {
      enabled: true,
      colonyId: id,
      items,
    };
  };
  registerDual(app, 'get', '/v1/colonies/:id/activity-feed', activityFeedHandler);
  registerDual(app, 'get', '/v1/colony/colonies/:id/activity-feed', activityFeedHandler);

  app.get('/widget', async (req, reply) => {
    const id = String((req.query as any)?.id || '');
    const theme = String((req.query as any)?.theme || 'dark') === 'light' ? 'light' : 'dark';
    const data: any = id ? await buildWidgetPayload(id) : null;
    if (!data || data.disabled) {
      return reply.type('text/html').status(data ? 403 : 404).send(
        `<!doctype html><html><body style="font-family:system-ui;background:#09090b;color:#a1a1aa;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">${data ? 'Colony Widget Disabled' : 'Colony Not Found'}</body></html>`
      );
    }
    const bg = theme === 'light' ? '#ffffff' : '#09090b';
    const fg = theme === 'light' ? '#09090b' : '#f4f4f5';
    const channelsHtml = (data.channels || [])
      .slice(0, 8)
      .map((c: any) => `<li style="padding:6px 10px;border:1px solid rgba(128,128,128,0.2);border-radius:8px;margin-bottom:6px;font-size:12px;"># ${String(c.name).replace(/[<>&"]/g, '')}</li>`)
      .join('');
    const safeInviteHref =
      data.instant_invite && /^https?:\/\//i.test(String(data.instant_invite))
        ? String(data.instant_invite).replace(/[<>"']/g, '')
        : '';
    return reply.type('text/html').send(
      `<!doctype html><html><body style="font-family:system-ui;background:${bg};color:${fg};margin:0;padding:16px;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;"><strong style="font-size:15px;">${String(data.name).replace(/[<>&"]/g, '')}</strong><span style="font-size:11px;opacity:.75;">${data.presence_count} members</span></div><ul style="list-style:none;padding:0;margin:0 0 12px 0;">${channelsHtml}</ul>${safeInviteHref ? `<a href="${safeInviteHref}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:8px 14px;border:1px solid rgba(128,128,128,0.4);border-radius:8px;color:${fg};text-decoration:none;font-size:12px;font-weight:600;">Join Colony</a>` : ''}</body></html>`
    );
  });
}
