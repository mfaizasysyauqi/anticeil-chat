"use strict";
const { buildOfflineColonyMembers } = require(".././kv-parity.service");

function registerChunk023(app, __engineCtx) {
const getColonyMembersHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const hubId = req.params?.hubId || req.params?.id;
        if (!hubId || hubId === 'anticeil') {
            return reply.send([]);
        }
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(
                    `SELECT DISTINCT ON (m.user_id)
                        m.user_id as id,
                        m.role,
                        m.role_label as "roleLabel",
                        m.nickname,
                        m.join_method as "joinMethod",
                        m.created_at as "joinedAt",
                        ui."firstName",
                        ui."lastName",
                        ui.email,
                        ui."imageUrl" as avatar,
                        u."platformRole",
                        u.created as "accountCreatedAt",
                        p.avatar_url AS profile_avatar,
                        p.widgets AS profile_widgets
                     FROM anticeil_community_members m
                     LEFT JOIN "user" u ON u.id = m.user_id
                     LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                     LEFT JOIN "anticeil_user_profiles" p ON (p.user_id = m.user_id OR p.user_id = u.id OR p.user_id = ui.id)
                     WHERE m.hub_id = $1
                     ORDER BY m.user_id, CASE WHEN m.role = 'owner' THEN 1 WHEN m.role = 'admin' THEN 2 ELSE 3 END ASC`,
                    [hubId]
                );
                const enriched = [];
                for (const r of rows || []) {
                    const name = `${r.firstName || ''} ${r.lastName || ''}`.trim() || r.email?.split('@')[0] || 'Pengguna Anticeil';
                    let widgets = {};
                    try {
                        widgets = typeof r.profile_widgets === 'string' ? JSON.parse(r.profile_widgets) : (r.profile_widgets || {});
                    } catch {}
                    const resolvedAvatar =
                        (r.profile_avatar && !String(r.profile_avatar).includes('logo.'))
                            ? r.profile_avatar
                            : (r.avatar || null);
                    const colProf = await __engineCtx.kvGet(`colony_member_profile_${hubId}_${r.id}`, null);
                    enriched.push({
                        id: r.id,
                        name,
                        nickname: colProf?.nickname || r.nickname || null,
                        email: r.email || '',
                        avatar: colProf?.avatar || resolvedAvatar,
                        username: r.email?.split('@')[0]?.toLowerCase().replace(/[^a-z0-9_]/g, '') || null,
                        role: r.role || 'member',
                        roleLabel: r.roleLabel || (r.role === 'owner' ? 'Pemilik' : r.role === 'admin' ? 'Admin' : undefined),
                        platformRole: r.platformRole || undefined,
                        displayNameStyle: widgets.displayNameStyle || 'default',
                        avatarDecoration: widgets.avatarDecoration || 'none',
                        nameplate: widgets.nameplate || 'none',
                        customCosmeticUrls: widgets.customCosmeticUrls || undefined,
                        joinedAt: r.joinedAt || null,
                        accountCreatedAt: r.accountCreatedAt || null,
                        joinMethod: r.joinMethod || (r.role === 'owner' ? 'Pembuat Colony' : 'Tautan Undangan'),
                        status: __engineCtx.resolvePublicPresenceStatus(r.id, __engineCtx.getReqUserId(req)),
                    });
                }
                return reply.send(enriched);
            } catch (e) {
                console.error('[getColonyMembersHandler] Error:', e);
            }
        }
        return reply.send(await buildOfflineColonyMembers({ hubId, memoryHubs: __engineCtx.memoryHubs, memoryHubMembers: __engineCtx.memoryHubMembers }));
    };
    Object.assign(__engineCtx, { getColonyMembersHandler });
}

module.exports = { registerChunk023 };
