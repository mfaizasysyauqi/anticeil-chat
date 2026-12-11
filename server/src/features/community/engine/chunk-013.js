"use strict";
const { env } = require("../../../config/env");
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk013(app, __engineCtx) {
const updateHubSoundHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { hubId, soundId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const { name, emoji, volume } = req.body || {};
        const cleanName = name !== undefined ? String(name).trim().slice(0, 32) : undefined;
        if (cleanName !== undefined && !cleanName) {
            return reply.status(400).send({ message: 'Nama suara tidak boleh kosong' });
        }
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady && soundId) {
            try {
                await ds.query(
                    `UPDATE anticeil_community_server_sounds
                     SET name = COALESCE($1, name),
                         emoji = COALESCE($2, emoji),
                         volume = COALESCE($3, volume)
                     WHERE id = $4`,
                    [cleanName ?? null, emoji ?? null, typeof volume === 'number' ? volume : null, soundId]
                );
            } catch (e) {}
        }
        if (!__engineCtx.memorySounds[hubId]) __engineCtx.memorySounds[hubId] = [...__engineCtx.defaultColonySounds.map(s => ({ ...s, hubId }))];
        __engineCtx.memorySounds[hubId] = __engineCtx.memorySounds[hubId].map(s =>
            s.id === soundId
                ? { ...s, ...(cleanName ? { name: cleanName } : {}), ...(emoji ? { emoji } : {}), ...(typeof volume === 'number' ? { volume } : {}) }
                : s
        );
        await persistCoreStoreKv('sounds', __engineCtx.memorySounds);
        const payload = { id: soundId, hubId, ...(cleanName ? { name: cleanName } : {}), ...(emoji ? { emoji } : {}), ...(typeof volume === 'number' ? { volume } : {}) };
        if (app.io) app.io.emit('COMMUNITY_SOUND_UPDATED', payload);
        return reply.send({ success: true, ...payload });
    };
const deleteHubSoundHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { hubId: paramHubId, soundId } = req.params;
        const ds = await __engineCtx.getDb();
        let resolvedHubId = paramHubId || null;
        if (!resolvedHubId) {
            for (const hid of Object.keys(__engineCtx.memorySounds)) {
                if ((__engineCtx.memorySounds[hid] || []).some(s => s.id === soundId)) { resolvedHubId = hid; break; }
            }
        }
        if (!resolvedHubId && ds && __engineCtx.dbReady && soundId) {
            try {
                const f = await ds.query('SELECT hub_id FROM anticeil_community_server_sounds WHERE id = $1 LIMIT 1', [soundId]);
                resolvedHubId = f?.[0]?.hub_id || resolvedHubId;
            } catch {}
        }
        if (resolvedHubId) {
            const perm = await __engineCtx.requireHubPerm(req, reply, resolvedHubId, 'manage_colony');
            if (!perm) return;
        } else if (!__engineCtx.requireAuth(req, reply)) {
            return;
        }
        let soundName = soundId;
        for (const hid of Object.keys(__engineCtx.memorySounds)) {
            const hit = (__engineCtx.memorySounds[hid] || []).find(s => s.id === soundId);
            if (hit) { resolvedHubId = resolvedHubId || hid; soundName = hit.name || soundId; }
        }
        if (ds && __engineCtx.dbReady && soundId) {
            try {
                const found = await ds.query('SELECT hub_id, name FROM anticeil_community_server_sounds WHERE id = $1 LIMIT 1', [soundId]);
                if (found?.[0]) {
                    resolvedHubId = resolvedHubId || found[0].hub_id;
                    soundName = found[0].name || soundName;
                }
                await ds.query('DELETE FROM anticeil_community_server_sounds WHERE id = $1', [soundId]);
            } catch (e) {}
        }
        if (resolvedHubId && !__engineCtx.memorySounds[resolvedHubId]) {
            __engineCtx.memorySounds[resolvedHubId] = [...__engineCtx.defaultColonySounds.map(s => ({ ...s, hubId: resolvedHubId }))];
        }
        for (const hid of Object.keys(__engineCtx.memorySounds)) {
            __engineCtx.memorySounds[hid] = __engineCtx.memorySounds[hid].filter(s => s.id !== soundId);
        }
        await persistCoreStoreKv('sounds', __engineCtx.memorySounds);
        if (resolvedHubId) {
            await __engineCtx.auditAction(req, ds, resolvedHubId, 'SOUND_DELETED', soundName, { _targetId: soundId });
        }
        if (app.io) app.io.emit('COMMUNITY_SOUND_DELETED', { soundId });
        return { success: true, id: soundId };
    };
const playHubSoundHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { soundId } = req.params;
        const { hubId, channelId, name, emoji, url, soundType, volume } = req.body || {};
        if (channelId) {
            const acc = await __engineCtx.requireChannelMembership(req, reply, channelId);
            if (!acc) return;
        }
        const payload = {
            hubId: hubId || req.params.hubId,
            channelId: channelId || null,
            soundId,
            name: name || 'Sound',
            emoji: emoji || '≡ƒöè',
            url: url || null,
            soundType: soundType || (soundId.startsWith('def_') ? soundId.replace('def_', '') : 'synthesized'),
            volume: volume !== undefined ? Number(volume) : 1.0,
            triggeredBy: req.principal?.name || 'Member',
            timestamp: Date.now()
        };
        if (app.io) {
            app.io.emit('COMMUNITY_SOUNDBOARD_PLAYED', payload);
        }
        return { success: true, ...payload };
    };
const searchGifsHandler = async (req) => {
        const query = String(req.query?.q || '').trim();
        const limit = Math.min(Math.max(parseInt(req.query?.limit || '20', 10) || 20, 1), 50);
        const giphyKey = process.env.GIPHY_API_KEY || '';
        const tenorKey = process.env.TENOR_API_KEY || '';

        if (giphyKey) {
            try {
                const endpoint = query
                    ? `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(giphyKey)}&q=${encodeURIComponent(query)}&limit=${limit}&rating=pg-13`
                    : `https://api.giphy.com/v1/gifs/trending?api_key=${encodeURIComponent(giphyKey)}&limit=${limit}&rating=pg-13`;
                const res = await fetch(endpoint);
                if (res.ok) {
                    const data = await res.json();
                    if (Array.isArray(data?.data)) {
                        return data.data.map(g => ({
                            id: g.id,
                            title: g.title || 'GIF',
                            url: g.images?.original?.url || g.images?.downsized?.url,
                            previewUrl: g.images?.fixed_width_small?.url || g.images?.fixed_width?.url,
                            category: query || 'trending'
                        })).filter(g => Boolean(g.url));
                    }
                }
            } catch {}
        }

        if (tenorKey) {
            try {
                const endpoint = query
                    ? `https://tenor.googleapis.com/v2/search?key=${encodeURIComponent(tenorKey)}&q=${encodeURIComponent(query)}&limit=${limit}&media_filter=gif,tinygif`
                    : `https://tenor.googleapis.com/v2/featured?key=${encodeURIComponent(tenorKey)}&limit=${limit}&media_filter=gif,tinygif`;
                const res = await fetch(endpoint);
                if (res.ok) {
                    const data = await res.json();
                    if (Array.isArray(data?.results)) {
                        return data.results.map(g => ({
                            id: g.id,
                            title: g.content_description || 'GIF',
                            url: g.media_formats?.gif?.url || g.media_formats?.mediumgif?.url,
                            previewUrl: g.media_formats?.tinygif?.url || g.media_formats?.nanogif?.url,
                            category: query || 'trending'
                        })).filter(g => Boolean(g.url));
                    }
                }
            } catch {}
        }

        const catalog = [
            { id: 'g1', title: 'Happy Dance Celebration', url: 'https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/giphy.gif', previewUrl: 'https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/200w.gif', category: 'dance' },
            { id: 'g2', title: 'Celebration Birthday', url: 'https://media.giphy.com/media/10hO3rDNqqg2Xe/giphy.gif', previewUrl: 'https://media.giphy.com/media/10hO3rDNqqg2Xe/200w.gif', category: 'happy-birthday' },
            { id: 'g3', title: 'Cute Cat Laugh LOL', url: 'https://media.giphy.com/media/MDJ9IbxxvDUQM/giphy.gif', previewUrl: 'https://media.giphy.com/media/MDJ9IbxxvDUQM/200w.gif', category: 'lol' },
            { id: 'g4', title: 'Laughing Dog LOL', url: 'https://media.giphy.com/media/10yXFkBJ0MwGQg/giphy.gif', previewUrl: 'https://media.giphy.com/media/10yXFkBJ0MwGQg/200w.gif', category: 'lol' },
            { id: 'g5', title: 'Bear Wave Hello', url: 'https://media.giphy.com/media/VbEC9WchxkiWTL5PFo/giphy.gif', previewUrl: 'https://media.giphy.com/media/VbEC9WchxkiWTL5PFo/200w.gif', category: 'hello' },
            { id: 'g6', title: 'Tom Hanks Wave Hello', url: 'https://media.giphy.com/media/xT9IgG50Fb7Mi0prBC/giphy.gif', previewUrl: 'https://media.giphy.com/media/xT9IgG50Fb7Mi0prBC/200w.gif', category: 'hello' },
            { id: 'g7', title: 'Warm Hug Love', url: 'https://media.giphy.com/media/KztT2c4uNxKKBosTht/giphy.gif', previewUrl: 'https://media.giphy.com/media/KztT2c4uNxKKBosTht/200w.gif', category: 'love' },
            { id: 'g8', title: 'Gamer Rage Smash', url: 'https://media.giphy.com/media/8vUEXZA2me7vnuUvrs/giphy.gif', previewUrl: 'https://media.giphy.com/media/8vUEXZA2me7vnuUvrs/200w.gif', category: 'gaming' },
            { id: 'g9', title: 'Mind Blown Reaction', url: 'https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/giphy.gif', previewUrl: 'https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/200w.gif', category: 'reaction' },
            { id: 'g10', title: 'Applause Great Job', url: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1GhO/giphy.gif', previewUrl: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1GhO/200w.gif', category: 'clap' },
            { id: 'g11', title: 'Thumbs Up Cool', url: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif', previewUrl: 'https://media.giphy.com/media/111ebonMs90YLu/200w.gif', category: 'reaction' },
            { id: 'g12', title: 'Victory Groove Dance', url: 'https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif', previewUrl: 'https://media.giphy.com/media/artj92V8o75VPL7AeQ/200w.gif', category: 'dance' },
            { id: 'g13', title: 'Gaming Victory Royale', url: 'https://media.giphy.com/media/3oKIPnAiaMCws8nOsE/giphy.gif', previewUrl: 'https://media.giphy.com/media/3oKIPnAiaMCws8nOsE/200w.gif', category: 'gaming' },
            { id: 'g14', title: 'Thank You Heart Love', url: 'https://media.giphy.com/media/3oEdva9BUHPIs2SkGk/giphy.gif', previewUrl: 'https://media.giphy.com/media/3oEdva9BUHPIs2SkGk/200w.gif', category: 'love' }
        ];
        if (!query) return catalog.slice(0, limit);
        const lower = query.toLowerCase();
        return catalog.filter(g => g.title.toLowerCase().includes(lower) || g.category.toLowerCase().includes(lower)).slice(0, limit);
    };
const memoryChannelReads = {};
const markChannelReadHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.getReqUserId(req);
        if (!userId) return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' });
        const { channelId } = req.params;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(`
                    INSERT INTO anticeil_community_channel_reads (user_id, channel_id, last_read_at)
                    VALUES ($1, $2, NOW())
                    ON CONFLICT (user_id, channel_id)
                    DO UPDATE SET last_read_at = NOW()
                `, [userId, channelId]);
            } catch (e) {
                console.error('Failed to update channel read timestamp:', e);
            }
        }
        memoryChannelReads[`${userId}_${channelId}`] = Date.now();
        await persistCoreStoreKv('channel_reads', memoryChannelReads);
        if (app.io) {
            app.io.emit('COMMUNITY_CHANNEL_READ', { userId, channelId, readAt: new Date().toISOString() });
        }
        return reply.send({ success: true, channelId, userId });
    };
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
                const lastRead = memoryChannelReads[`${userId}_${chId}`] || 0;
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
    Object.assign(__engineCtx, { updateHubSoundHandler, deleteHubSoundHandler, playHubSoundHandler, searchGifsHandler, memoryChannelReads, markChannelReadHandler, getUnreadCountsHandler });
}

module.exports = { registerChunk013 };
