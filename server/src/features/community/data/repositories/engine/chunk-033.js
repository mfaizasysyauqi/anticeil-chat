"use strict";
const { verifiedGetReqUserId, isOfficialPlatformAdmin } = require("../../../../../core/infrastructure/db");
const { assertColonyModerationPermission, verifyChannelAccess } = require("../moderation.service");
const { buildRealOfflineStatsAndInsights } = require("../kv-parity.service");

function registerChunk033(app, __engineCtx) {
const getInsightsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        if (hubId && hubId !== 'anticeil') {
            const perm = await requireHubPerm(req, reply, hubId, 'view_audit_log');
            if (!perm) return;
        } else if (!requireAuth(req, reply)) {
            return;
        }
        const days = Math.min(Math.max(Number(req.query?.days) || 30, 7), 90);

        let totalMessages = 0;
        let totalChannels = 0;
        let totalMembers = 1;
        let communicators = 0;
        const channelBreakdown = [];
        const dailyActivityMap = {};
        const hourlyBuckets = new Array(24).fill(0);

        const now = new Date();
        for (let i = days - 1; i >= 0; i--) {
            const d = new Date(now.getTime() - i * 86400000);
            const dateStr = d.toISOString().split('T')[0];
            dailyActivityMap[dateStr] = {
                date: dateStr,
                messages: 0,
                activeMembers: 0,
                voiceMinutes: 0
            };
        }

        if (ds && __engineCtx.dbReady) {
            try {
                const chRows = await ds.query('SELECT id, name, type, is_announcement FROM anticeil_community_channels WHERE hub_id = $1 AND (is_direct_message = false OR is_direct_message IS NULL)', [hubId]);
                totalChannels = chRows ? chRows.length : 0;

                const mRows = await ds.query('SELECT user_id, created_at FROM anticeil_community_members WHERE hub_id = $1', [hubId]);
                totalMembers = mRows ? mRows.length : 0;

                if (chRows && chRows.length > 0) {
                    const chIds = chRows.map(c => c.id);
                    const msgRows = await ds.query(
                        `SELECT channel_id, sender_id, created_at 
                         FROM anticeil_community_messages 
                         WHERE channel_id = ANY($1) 
                           AND created_at >= NOW() - ($2::text || ' days')::interval
                         ORDER BY created_at ASC`,
                        [chIds, String(days)]
                    );

                    const channelMap = {};
                    const communicatorsSet = new Set();
                    const dailyUsersMap = {};

                    for (const m of (msgRows || [])) {
                        totalMessages++;
                        channelMap[m.channel_id] = (channelMap[m.channel_id] || 0) + 1;
                        if (m.sender_id) communicatorsSet.add(m.sender_id);

                        const mDate = new Date(m.created_at);
                        const dayKey = mDate.toISOString().split('T')[0];
                        if (dailyActivityMap[dayKey]) {
                            dailyActivityMap[dayKey].messages += 1;
                            if (!dailyUsersMap[dayKey]) dailyUsersMap[dayKey] = new Set();
                            if (m.sender_id) dailyUsersMap[dayKey].add(m.sender_id);
                        }

                        const hour = mDate.getHours();
                        if (hour >= 0 && hour < 24) {
                            hourlyBuckets[hour] += 1;
                        }
                    }

                    communicators = communicatorsSet.size;
                    for (const dayKey of Object.keys(dailyUsersMap)) {
                        if (dailyActivityMap[dayKey]) {
                            dailyActivityMap[dayKey].activeMembers = dailyUsersMap[dayKey].size;
                        }
                    }

                    for (const ch of chRows) {
                        channelBreakdown.push({
                            channelId: ch.id,
                            channelName: ch.name,
                            channelType: ch.type || 'text',
                            messageCount: channelMap[ch.id] || 0
                        });
                    }
                }

                channelBreakdown.sort((a, b) => b.messageCount - a.messageCount);
                const dailyActivity = Object.values(dailyActivityMap);
                const maxHourVal = Math.max(...hourlyBuckets);
                const maxHourIdx = maxHourVal > 0 ? hourlyBuckets.indexOf(maxHourVal) : null;
                const peakSummary = maxHourIdx !== null
                    ? `${maxHourIdx.toString().padStart(2, '0')}:00 - ${((maxHourIdx + 3) % 24).toString().padStart(2, '0')}:00 WIB`
                    : 'Belum ada aktivitas';

                const totalChMsg = channelBreakdown.reduce((sum, c) => sum + c.messageCount, 0);
                channelBreakdown.forEach(c => {
                    c.percent = totalChMsg > 0 ? Math.round((c.messageCount / totalChMsg) * 100) : 0;
                });

                const annChannels = chRows.filter(c => c.is_announcement || c.type === 'announcement').map(c => c.id);
                const annMsgs = channelBreakdown.filter(c => annChannels.includes(c.channelId)).reduce((s, c) => s + c.messageCount, 0);
                const retentionPct = totalMembers > 0 ? Math.round((communicators / totalMembers) * 100) : 0;
                const midpoint = Math.floor(dailyActivity.length / 2);
                const prevMsgs = dailyActivity.slice(0, midpoint).reduce((s, d) => s + d.messages, 0);
                const currMsgs = dailyActivity.slice(midpoint).reduce((s, d) => s + d.messages, 0);
                const msgTrend = prevMsgs > 0 ? `${currMsgs >= prevMsgs ? '+' : ''}${Math.round(((currMsgs - prevMsgs) / prevMsgs) * 100)}%` : (currMsgs > 0 ? '+100%' : '0%');

                return {
                    hubId,
                    timeRangeDays: days,
                    overview: {
                        totalMembers,
                        communicators,
                        communicatorsTrend: msgTrend,
                        memberRetention: `${retentionPct}%`,
                        memberRetentionTrend: msgTrend,
                        welcomeCompletion: totalMembers > 0 ? `${Math.min(100, retentionPct)}%` : '0%',
                        welcomeCompletionTrend: '0%',
                        announcementViews: annMsgs,
                        announcementViewsTrend: '0%',
                        engagementScore: totalMembers > 0 ? Math.min(100, Math.round((communicators / totalMembers) * 100)) : 0
                    },
                    dailyActivity,
                    hourlyDistribution: hourlyBuckets.map((count, hour) => ({
                        hour,
                        hourLabel: `${hour}:00`,
                        count
                    })),
                    channelBreakdown: channelBreakdown.slice(0, 8),
                    peakHoursSummary: peakSummary
                };
            } catch (e) {
                console.warn('[getInsightsHandler error]', e?.message);
            }
        }

        return buildRealOfflineStatsAndInsights({
            hubId,
            days,
            memoryChannels: __engineCtx.memoryChannels,
            memoryMessages: __engineCtx.memoryMessages,
            memoryHubMembers: __engineCtx.memoryHubMembers,
            memoryHubs: __engineCtx.memoryHubs,
        }).insights;
    };
const webhookDocHandler = async (req, reply) => {
        return reply.send({
            name: 'Anticeil Realtime Chat Bot Webhook API',
            status: 'online',
            description: 'Kirim pesan instan langsung ke saluran Anticeil Chat / Messages via webhook HTTP POST.',
            endpoints: [
                'POST /api/v1/community/webhook',
                'POST /api/v1/messages/webhook',
                'POST /api/v1/community/bot/message',
                'POST /api/v1/messages/bot/message'
            ],
            payloadExample: {
                content: 'Halo! Pesan ini dikirim secara otomatis dari workflow Anticeil. 🤖',
                channel: 'general',
                botName: 'Activepieces Flow Bot',
                botAvatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=FlowBot',
                attachments: []
            }
        });
    };
function getReqUserId(req) {
        return verifiedGetReqUserId(req) || '';
    }
const userEconomyLocks = new Map();
async function withUserEconomyLock(userId, fn) {
        const key = String(userId || 'anon');
        const prev = userEconomyLocks.get(key) || Promise.resolve();
        const next = prev.then(fn, fn);
        userEconomyLocks.set(key, next.catch(() => undefined));
        try {
            return await next;
        } finally {
            if (userEconomyLocks.get(key) === next) {
                userEconomyLocks.delete(key);
            }
        }
    }
function requireAuth(req, reply) {
        const uid = verifiedGetReqUserId(req);
        if (!uid || uid === 'default-user' || uid === 'me') {
            reply.status(401).send({ ok: false, error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' });
            return null;
        }
        return uid;
    }
async function requireOfficialAdmin(req, reply) {
        const uid = requireAuth(req, reply);
        if (!uid) return null;
        const ok = await isOfficialPlatformAdmin(uid);
        if (!ok) {
            reply.status(403).send({ ok: false, error: 'FORBIDDEN', message: 'Khusus administrator resmi Anticeil.' });
            return null;
        }
        return uid;
    }
async function requireHubPerm(req, reply, hubId, requiredPerm = 'manage_colony', opts = undefined) {
        const uid = requireAuth(req, reply);
        if (!uid) return null;
        const ds = await __engineCtx.getDb();
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, requiredPerm, opts);
        if (!perm.ok) {
            reply.status(perm.status).send({ error: perm.error, message: perm.message });
            return null;
        }
        return perm;
    }
async function requireChannelMembership(req, reply, channelId, opts = undefined) {
        const uid = requireAuth(req, reply);
        if (!uid) return null;
        const ds = await __engineCtx.getDb();
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const access = await verifyChannelAccess(modCtx, uid, channelId, opts);
        if (!access.ok) {
            reply.status(access.status || 403).send({ error: access.error, message: access.message });
            return null;
        }
        return { userId: uid, ...access };
    }
async function getDbUserProfile(ds, userId) {
        if (!ds || !userId) return null;
        try {
            const rows = await ds.query(`
                SELECT u.id, ui."firstName", ui."lastName", ui.email, ui."imageUrl", p.avatar_url, p.widgets
                FROM "user" u
                LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                LEFT JOIN "anticeil_user_profiles" p ON (p.user_id = u.id OR p.user_id = ui.id)
                WHERE u.id = $1 OR ui.id = $1 OR LOWER(ui.email) = LOWER($1)
                LIMIT 1
            `, [userId]);
            if (rows && rows[0]) {
                const u = rows[0];
                const name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email?.split('@')[0] || 'Pengguna Anticeil';
                const username = u.email ? u.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') : null;
                let avatar = u.avatar_url || u.imageUrl || null;
                if (avatar && (avatar.includes('logo.png') || avatar.includes('logo.svg') || avatar.includes('brand-assets'))) {
                    avatar = null;
                }
                let widgets = {};
                try {
                    widgets = typeof u.widgets === 'string' ? JSON.parse(u.widgets) : (u.widgets || {});
                } catch {}
                return {
                    id: u.id,
                    name,
                    username,
                    email: u.email || '',
                    avatar: avatar,
                    displayNameStyle: widgets.displayNameStyle || 'default',
                    avatarDecoration: widgets.avatarDecoration || 'none',
                    nameplate: widgets.nameplate || 'none',
                };
            }
        } catch (e) {}
        return null;
    }
    Object.assign(__engineCtx, { getInsightsHandler, webhookDocHandler, getReqUserId, withUserEconomyLock, requireAuth, requireOfficialAdmin, requireHubPerm, requireChannelMembership, getDbUserProfile });
}

module.exports = { registerChunk033 };
