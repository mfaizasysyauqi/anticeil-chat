"use strict";
const { listOfflineUsers } = require(".././kv-parity.service");

function registerChunk018(app, __engineCtx) {
const getUnreadCountsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.getReqUserId(req);
        if (!userId) return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' });
        const ds = await __engineCtx.getDb();
        const counts = {
            anticeil: 0,
            servers: {},
            friends: {},
            channels: {},
            total: 0
        };

        if (ds && __engineCtx.dbReady) {
            try {
                // 1. Calculate unread messages from database where message was created after user's last_read_at
                const rows = await ds.query(`
                    SELECT 
                        m.channel_id,
                        c.hub_id,
                        c.category,
                        c.is_direct_message,
                        c.dm_user_id,
                        COUNT(m.id)::int AS unread_count
                    FROM anticeil_community_messages m
                    LEFT JOIN anticeil_community_channels c 
                        ON c.id = m.channel_id
                    LEFT JOIN anticeil_community_channel_reads r 
                        ON r.channel_id = m.channel_id AND r.user_id = $1
                    WHERE m.sender_id != $1
                      AND (r.last_read_at IS NULL OR m.created_at > r.last_read_at)
                    GROUP BY m.channel_id, c.hub_id, c.category, c.is_direct_message, c.dm_user_id
                `, [userId]);

                let totalDmUnread = 0;

                for (const r of (rows || [])) {
                    const count = parseInt(r.unread_count, 10) || 0;
                    if (count <= 0) continue;

                    const chId = r.channel_id;
                    const hubId = r.hub_id || 'anticeil';
                    const isDm = r.is_direct_message || r.category === 'DIRECT MESSAGES' || chId.startsWith('dm-');

                    counts.channels[chId] = (counts.channels[chId] || 0) + count;
                    counts.total += count;

                    if (isDm) {
                        totalDmUnread += count;
                        let friendId = r.dm_user_id;
                        if (!friendId && chId.startsWith('dm-')) {
                            const parts = chId.slice(3).split('-');
                            friendId = parts.find(p => p !== userId) || parts[0];
                        }
                        if (friendId) {
                            counts.friends[friendId] = (counts.friends[friendId] || 0) + count;
                            counts.friends[`dm-${friendId}`] = (counts.friends[`dm-${friendId}`] || 0) + count;
                        }
                    } else if (hubId && hubId !== 'anticeil') {
                        counts.servers[hubId] = (counts.servers[hubId] || 0) + count;
                    }
                }

                // 2. Add unread direct notifications for anticeil logo
                let unreadNotifs = 0;
                try {
                    const notifRows = await ds.query(`
                        SELECT COUNT(*)::int AS count
                        FROM anticeil_notifications
                        WHERE (user_id = $1 OR user_id = 'all')
                          AND is_read = FALSE
                    `, [userId]);
                    unreadNotifs = parseInt(notifRows?.[0]?.count, 10) || 0;
                } catch (e) {}

                counts.anticeil = totalDmUnread + unreadNotifs;

                const flatMap = {
                    anticeil: counts.anticeil,
                    ...counts.servers,
                    ...counts.friends,
                    ...counts.channels
                };

                return reply.send({
                    success: true,
                    counts,
                    unreadCounts: flatMap
                });
            } catch (e) {
                console.error('Error calculating database unread counts:', e);
            }
        }

        // In-memory fallback calculation
        try {
            let totalDmUnread = 0;
            for (const chId in __engineCtx.memoryMessages) {
                const msgs = __engineCtx.memoryMessages[chId] || [];
                const lastRead = __engineCtx.memoryChannelReads[`${userId}_${chId}`] || 0;
                const unread = msgs.filter(m => m.senderId !== userId && new Date(m.createdAt).getTime() > lastRead).length;
                if (unread > 0) {
                    counts.channels[chId] = unread;
                    counts.total += unread;
                    if (chId.startsWith('dm-')) {
                        totalDmUnread += unread;
                        const friendId = chId.replace('dm-', '');
                        counts.friends[friendId] = (counts.friends[friendId] || 0) + unread;
                        counts.friends[`dm-${friendId}`] = (counts.friends[`dm-${friendId}`] || 0) + unread;
                    }
                }
            }
            counts.anticeil = totalDmUnread;
            return reply.send({
                success: true,
                counts,
                unreadCounts: {
                    anticeil: counts.anticeil,
                    ...counts.servers,
                    ...counts.friends,
                    ...counts.channels
                }
            });
        } catch (e) {}

        return reply.send({ success: true, counts, unreadCounts: { anticeil: 0 } });
    };
const getMembersHandler = async (req) => {
        const ds = await __engineCtx.getDb();
        const platformId = await __engineCtx.resolvePlatformId(req, ds);
        let projectId = req.query?.projectId;
        if (!projectId && req.principal?.projectId) {
            projectId = req.principal.projectId;
        }
        if (!projectId) {
            try {
                const auth = req.headers && req.headers.authorization;
                if (auth && auth.startsWith('Bearer ')) {
                    const parts = auth.substring(7).split('.');
                    if (parts.length === 3) {
                        const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
                        if (payload && payload.projectId) projectId = payload.projectId;
                    }
                }
            } catch (e) {}
        }

        if (ds) {
            try {
                const users = await ds.query(`
                    SELECT 
                        u.id, 
                        u."platformRole", 
                        ui."firstName", 
                        ui."lastName", 
                        ui.email, 
                        ui."imageUrl",
                        pm_info."projectRoleName"
                    FROM "user" u
                    LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                    LEFT JOIN LATERAL (
                        SELECT pr.name as "projectRoleName"
                        FROM "project_member" pm
                        LEFT JOIN "project_role" pr ON pm."projectRoleId" = pr.id
                        WHERE pm."userId" = u.id AND (pm."projectId" = $2 OR $2 IS NULL)
                        ORDER BY 
                            CASE 
                                WHEN pr.name = 'Admin' THEN 1
                                WHEN pr.name = 'Editor' THEN 2
                                WHEN pr.name = 'Viewer' THEN 3
                                ELSE 4
                            END ASC
                        LIMIT 1
                    ) pm_info ON true
                    WHERE u."platformId" = $1 OR $1 IS NULL
                    ORDER BY 
                        CASE 
                            WHEN u."platformRole" = 'ADMIN' THEN 1
                            WHEN u."platformRole" = 'OPERATOR' THEN 2
                            WHEN pm_info."projectRoleName" = 'Admin' THEN 3
                            WHEN pm_info."projectRoleName" = 'Editor' THEN 4
                            WHEN pm_info."projectRoleName" = 'Viewer' THEN 5
                            ELSE 6
                        END ASC,
                        ui."firstName" ASC
                    LIMIT 200
                `, [platformId, projectId || null]);

                let boostersSet = new Set();
                let subscriptionsMap = {};
                try {
                    const boosterRows = await ds.query(
                        "SELECT DISTINCT user_id FROM anticeil_community_boosters WHERE COALESCE(status, 'active') = 'active' AND (expires_at IS NULL OR expires_at > NOW())"
                    );
                    for (const b of boosterRows || []) {
                        if (b.user_id) boostersSet.add(b.user_id);
                    }
                    const subRows = await ds.query(
                        "SELECT user_id, plan_id FROM anticeil_user_subscriptions WHERE status = 'active' OR (status = 'canceled' AND renews_at > NOW())"
                    );
                    for (const s of subRows || []) {
                        if (s.user_id) subscriptionsMap[s.user_id] = s.plan_id;
                    }
                } catch (err) {}

                return (users || []).map(u => {
                    let role = 'member';
                    let roleLabel = 'Anggota Platform';

                    if (u.platformRole === 'ADMIN') {
                        role = 'platform_admin';
                        roleLabel = 'Admin Platform';
                    } else if (u.platformRole === 'OPERATOR') {
                        role = 'platform_operator';
                        roleLabel = 'Operator Platform';
                    } else if (u.projectRoleName === 'Admin') {
                        role = 'project_admin';
                        roleLabel = 'Admin Proyek';
                    } else if (u.projectRoleName === 'Editor') {
                        role = 'project_editor';
                        roleLabel = 'Editor Proyek';
                    } else if (u.projectRoleName === 'Viewer') {
                        role = 'project_viewer';
                        roleLabel = 'Viewer Proyek';
                    }

                    return {
                        id: u.id,
                        name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email || 'User',
                        email: u.email || '',
                        avatar: u.imageUrl || null,
                        role,
                        roleLabel,
                        platformRole: u.platformRole,
                        projectRole: u.projectRoleName || null,
                        isBooster: Boolean(boostersSet.has(u.id)),
                        subscriptionPlan: subscriptionsMap[u.id] || 'free',
                        status: 'online'
                    };
                });
            } catch (e) {}
        }
        return listOfflineUsers('', 200);
    };
    Object.assign(__engineCtx, { getUnreadCountsHandler, getMembersHandler });
}

module.exports = { registerChunk018 };
