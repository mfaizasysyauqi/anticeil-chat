"use strict";
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk016(app, __engineCtx) {
const deleteHubStickerHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { hubId: paramHubId, stickerId } = req.params;
        const ds = await __engineCtx.getDb();
        let resolvedHubId = paramHubId || null;
        if (!resolvedHubId && ds && __engineCtx.dbReady && stickerId) {
            try {
                const f = await ds.query('SELECT hub_id FROM anticeil_community_server_stickers WHERE id = $1 LIMIT 1', [stickerId]);
                resolvedHubId = f?.[0]?.hub_id || resolvedHubId;
            } catch {}
        }
        if (resolvedHubId) {
            const perm = await __engineCtx.requireHubPerm(req, reply, resolvedHubId, 'manage_colony');
            if (!perm) return;
        } else if (!__engineCtx.requireAuth(req, reply)) {
            return;
        }
        let stickerName = stickerId;
        if (ds && __engineCtx.dbReady && stickerId) {
            try {
                const found = await ds.query('SELECT hub_id, name FROM anticeil_community_server_stickers WHERE id = $1 LIMIT 1', [stickerId]);
                if (found?.[0]) {
                    resolvedHubId = resolvedHubId || found[0].hub_id;
                    stickerName = found[0].name || stickerId;
                }
                await ds.query('DELETE FROM anticeil_community_server_stickers WHERE id = $1', [stickerId]);
            } catch (e) {}
        }
        for (const hid of Object.keys(__engineCtx.memoryStickers)) {
            const hit = (__engineCtx.memoryStickers[hid] || []).find(s => s.id === stickerId);
            if (hit) {
                resolvedHubId = resolvedHubId || hid;
                stickerName = hit.name || stickerName;
            }
            __engineCtx.memoryStickers[hid] = (__engineCtx.memoryStickers[hid] || []).filter(s => s.id !== stickerId);
        }
        await persistCoreStoreKv('stickers', __engineCtx.memoryStickers);
        if (resolvedHubId) {
            await __engineCtx.auditAction(req, ds, resolvedHubId, 'STICKER_DELETED', stickerName, { _targetId: stickerId });
        }
        if (app.io) app.io.emit('COMMUNITY_STICKER_DELETED', { stickerId });
        return { success: true, id: stickerId };
    };
const updateHubStickerHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { hubId, stickerId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const { name, tags } = req.body || {};
        const cleanName = name !== undefined ? String(name).trim().slice(0, 32) : undefined;
        if (cleanName !== undefined && !cleanName) {
            return reply.status(400).send({ message: 'Nama stiker tidak boleh kosong' });
        }
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady && stickerId) {
            try {
                await ds.query(
                    `UPDATE anticeil_community_server_stickers
                     SET name = COALESCE($1, name),
                         tags = CASE WHEN $2::text IS NOT NULL THEN $2 ELSE tags END
                     WHERE id = $3`,
                    [cleanName ?? null, Array.isArray(tags) ? JSON.stringify(tags) : null, stickerId]
                );
            } catch (e) {}
        }
        if (__engineCtx.memoryStickers[hubId]) {
            __engineCtx.memoryStickers[hubId] = __engineCtx.memoryStickers[hubId].map(s =>
                s.id === stickerId
                    ? { ...s, ...(cleanName ? { name: cleanName } : {}), ...(Array.isArray(tags) ? { tags } : {}) }
                    : s
            );
            await persistCoreStoreKv('stickers', __engineCtx.memoryStickers);
        }
        const payload = { id: stickerId, hubId, ...(cleanName ? { name: cleanName } : {}), ...(Array.isArray(tags) ? { tags } : {}) };
        if (hubId) {
            await __engineCtx.auditAction(req, ds, hubId, 'STICKER_UPDATED', cleanName || stickerId, { _targetId: stickerId });
        }
        if (app.io) app.io.emit('COMMUNITY_STICKER_UPDATED', payload);
        return { success: true, ...payload };
    };
const updateHubEmojiHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { hubId, emojiId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const { name } = req.body || {};
        const cleanName = String(name || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 32);
        if (!cleanName) {
            return reply.status(400).send({ message: 'Nama emoji tidak valid' });
        }
        const code = `:${cleanName}:`;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady && emojiId) {
            try {
                await ds.query(
                    'UPDATE anticeil_community_server_emojis SET name = $1, code = $2 WHERE id = $3',
                    [cleanName, code, emojiId]
                );
            } catch (e) {}
        }
        if (__engineCtx.memoryEmojis[hubId]) {
            __engineCtx.memoryEmojis[hubId] = __engineCtx.memoryEmojis[hubId].map(e => e.id === emojiId ? { ...e, name: cleanName, code } : e);
        }
        const kvEmojisUpd = await __engineCtx.kvGet(`colony_emojis_${hubId}`, []);
        if (Array.isArray(kvEmojisUpd) && kvEmojisUpd.length > 0) {
            await __engineCtx.kvSet(`colony_emojis_${hubId}`, kvEmojisUpd.map(e => e.id === emojiId ? { ...e, name: cleanName, code } : e));
        }
        const payload = { id: emojiId, hubId, name: cleanName, code };
        if (hubId) {
            await __engineCtx.auditAction(req, ds, hubId, 'EMOJI_UPDATED', cleanName, { _targetId: emojiId, code });
        }
        if (app.io) app.io.emit('COMMUNITY_EMOJI_UPDATED', payload);
        return { success: true, ...payload };
    };
const deleteHubEmojiHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { hubId: paramHubId, emojiId } = req.params;
        const ds = await __engineCtx.getDb();
        let resolvedHubId = paramHubId || null;
        if (!resolvedHubId) {
            for (const hid of Object.keys(__engineCtx.memoryEmojis)) {
                if ((__engineCtx.memoryEmojis[hid] || []).some(e => e.id === emojiId)) { resolvedHubId = hid; break; }
            }
        }
        if (!resolvedHubId && ds && __engineCtx.dbReady && emojiId) {
            try {
                const f = await ds.query('SELECT hub_id FROM anticeil_community_server_emojis WHERE id = $1 LIMIT 1', [emojiId]);
                resolvedHubId = f?.[0]?.hub_id || resolvedHubId;
            } catch {}
        }
        if (resolvedHubId) {
            const perm = await __engineCtx.requireHubPerm(req, reply, resolvedHubId, 'manage_colony');
            if (!perm) return;
        } else if (!__engineCtx.requireAuth(req, reply)) {
            return;
        }
        let emojiName = emojiId;
        if (!resolvedHubId) {
            for (const hid of Object.keys(__engineCtx.memoryEmojis)) {
                const hit = (__engineCtx.memoryEmojis[hid] || []).find(e => e.id === emojiId);
                if (hit) { resolvedHubId = hid; emojiName = hit.name || emojiId; break; }
            }
        }
        if (ds && __engineCtx.dbReady && emojiId) {
            try {
                const found = await ds.query('SELECT hub_id, name FROM anticeil_community_server_emojis WHERE id = $1 LIMIT 1', [emojiId]);
                if (found?.[0]) {
                    resolvedHubId = resolvedHubId || found[0].hub_id;
                    emojiName = found[0].name || emojiName;
                }
                await ds.query('DELETE FROM anticeil_community_server_emojis WHERE id = $1', [emojiId]);
            } catch (e) {}
        }
        for (const hid of Object.keys(__engineCtx.memoryEmojis)) {
            __engineCtx.memoryEmojis[hid] = (__engineCtx.memoryEmojis[hid] || []).filter(e => e.id !== emojiId);
        }
        if (resolvedHubId) {
            const kvEmojisDel = await __engineCtx.kvGet(`colony_emojis_${resolvedHubId}`, []);
            if (Array.isArray(kvEmojisDel)) {
                await __engineCtx.kvSet(`colony_emojis_${resolvedHubId}`, kvEmojisDel.filter(e => e.id !== emojiId));
            }
            await __engineCtx.auditAction(req, ds, resolvedHubId, 'EMOJI_DELETED', emojiName, { _targetId: emojiId });
        }
        if (app.io) app.io.emit('COMMUNITY_EMOJI_DELETED', { emojiId });
        return { success: true, id: emojiId };
    };
const defaultColonySounds = [
        { id: 'def_airhorn', name: 'Airhorn', emoji: '🎺', volume: 0.8, soundType: 'airhorn' },
        { id: 'def_quack', name: 'Quack', emoji: '🦆', volume: 0.7, soundType: 'quack' },
        { id: 'def_tada', name: 'Tada 🎉', emoji: '🎉', volume: 0.8, soundType: 'tada' },
        { id: 'def_bonk', name: 'Bonk', emoji: '💥', volume: 0.9, soundType: 'bonk' },
        { id: 'def_ding', name: 'Bell Ding', emoji: '🔔', volume: 0.7, soundType: 'ding' },
    ];
const getHubSoundsHandler = async (req) => {
        await __engineCtx.ensureTables();
        const { hubId } = req.params;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_server_sounds WHERE hub_id = $1 ORDER BY created_at ASC', [hubId]);
                if (rows && rows.length > 0) {
                    return rows.map(r => ({
                        id: r.id,
                        hubId: r.hub_id,
                        name: r.name,
                        emoji: r.emoji || '🔊',
                        volume: Number(r.volume || 1.0),
                        url: r.sound_url,
                        soundType: r.sound_type || 'synthesized',
                        createdAt: r.created_at
                    }));
                }
            } catch (e) {}
        }
        if (Array.isArray(__engineCtx.memorySounds[hubId])) return __engineCtx.memorySounds[hubId];
        return defaultColonySounds.map(s => ({ ...s, hubId }));
    };
const createHubSoundHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { hubId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const { name, emoji = '🔊', volume = 1.0, url, soundType = 'synthesized' } = req.body || {};
        if (!name) return reply.status(400).send({ message: 'Nama suara wajib diisi' });

        const ds = await __engineCtx.getDb();
        const id = `snd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const soundItem = {
            id,
            hubId,
            name,
            emoji,
            volume: Number(volume || 1.0),
            url: url || null,
            soundType,
            createdAt: new Date().toISOString()
        };

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_server_sounds (id, hub_id, name, emoji, volume, sound_url, sound_type, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())',
                    [id, hubId, name, emoji, volume, url || null, soundType]
                );
            } catch (e) {}
        }
        if (!__engineCtx.memorySounds[hubId]) __engineCtx.memorySounds[hubId] = [...defaultColonySounds.map(s => ({ ...s, hubId }))];
        __engineCtx.memorySounds[hubId].push(soundItem);
        await persistCoreStoreKv('sounds', __engineCtx.memorySounds);
        if (hubId) {
            await __engineCtx.auditAction(req, ds, hubId, 'SOUND_CREATED', name, { _targetId: id, emoji });
        }
        if (app.io) app.io.emit('COMMUNITY_SOUND_CREATED', { hubId, sound: soundItem });
        return reply.status(201).send(soundItem);
    };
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
        if (!__engineCtx.memorySounds[hubId]) __engineCtx.memorySounds[hubId] = [...defaultColonySounds.map(s => ({ ...s, hubId }))];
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
    Object.assign(__engineCtx, { deleteHubStickerHandler, updateHubStickerHandler, updateHubEmojiHandler, deleteHubEmojiHandler, defaultColonySounds, getHubSoundsHandler, createHubSoundHandler, updateHubSoundHandler });
}

module.exports = { registerChunk016 };
