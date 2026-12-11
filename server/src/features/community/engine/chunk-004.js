"use strict";
const { ensureBoostLedgerSchema } = require(".././boost-reset.service");
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk004(app, __engineCtx) {
async function ensureTablesMigrations(ds) {
try {
                const count = await ds.query('SELECT count(*) as c FROM anticeil_community_hubs');
                if (count && count[0] && Number(count[0].c) === 0) {
                    await ds.query(`
                        INSERT INTO anticeil_community_hubs (id, name, description, icon_type, initials, invite_code, color, tags, emojis, boosts_count, boost_tier)
                        VALUES ('anticeil', 'Pesan Langsung', 'Saluran pesan langsung untuk obrolan pribadi dengan rekan tim.', 'logo', 'DM', NULL, 'bg-indigo-600', '["komunitas","anticeil"]', '[{"id":"1","name":"rocket","char":"🚀"},{"id":"2","name":"fire","char":"🔥"}]', 0, 0)
                        ON CONFLICT (id) DO NOTHING
                    `);
                }
            } catch (seedErr) {}
try {
                await ds.query(`
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS custom_invite_vanity VARCHAR(64);
                    ALTER TABLE anticeil_community_invites ADD COLUMN IF NOT EXISTS inviter_id VARCHAR(128);
                    ALTER TABLE anticeil_community_invites ADD COLUMN IF NOT EXISTS channel_id VARCHAR(128);
                    ALTER TABLE anticeil_community_audit_log ADD COLUMN IF NOT EXISTS actor_id VARCHAR(128);
                    ALTER TABLE anticeil_community_audit_log ADD COLUMN IF NOT EXISTS actor_avatar TEXT;
                    ALTER TABLE anticeil_community_audit_log ADD COLUMN IF NOT EXISTS target_id VARCHAR(128);
                    ALTER TABLE anticeil_notifications ADD COLUMN IF NOT EXISTS message_id VARCHAR(128);
                    ALTER TABLE anticeil_notifications ADD COLUMN IF NOT EXISTS hub_name VARCHAR(256);
                    ALTER TABLE anticeil_notifications ADD COLUMN IF NOT EXISTS target_user_ids TEXT;
                    DELETE FROM anticeil_community_invites
                     WHERE UPPER(code) IN ('ANTICEIL', 'KNNNLJFFM')
                        OR id LIKE 'inv_default_%';
                    UPDATE anticeil_community_hubs
                       SET invite_code = NULL
                     WHERE id = 'anticeil' AND UPPER(COALESCE(invite_code, '')) = 'ANTICEIL';
                `);

                const seenCodes = new Set(__engineCtx.RESERVED_INVITE_CODES);
                const existingInvRows = await ds.query('SELECT id, code FROM anticeil_community_invites ORDER BY created_at ASC, id ASC');
                for (const inv of existingInvRows || []) {
                    const lower = String(inv.code || '').trim().toLowerCase();
                    if (!lower || seenCodes.has(lower)) {
                        const freshCode = await __engineCtx.generateUniqueInviteCode(ds, seenCodes);
                        await ds.query('UPDATE anticeil_community_invites SET code = $1 WHERE id = $2', [freshCode, inv.id]);
                    } else {
                        seenCodes.add(lower);
                    }
                }

                const existingHubRows = await ds.query(
                    "SELECT id, invite_code, custom_invite_vanity FROM anticeil_community_hubs WHERE id != 'anticeil' ORDER BY created_at ASC, id ASC"
                );
                for (const h of existingHubRows || []) {
                    const lower = String(h.invite_code || '').trim().toLowerCase();
                    if (!lower || seenCodes.has(lower)) {
                        const freshCode = await __engineCtx.generateUniqueInviteCode(ds, seenCodes);
                        await ds.query('UPDATE anticeil_community_hubs SET invite_code = $1 WHERE id = $2', [freshCode, h.id]);
                    } else {
                        seenCodes.add(lower);
                    }
                    const vanityLower = String(h.custom_invite_vanity || '').trim().toLowerCase();
                    if (vanityLower && seenCodes.has(vanityLower)) {
                        await ds.query('UPDATE anticeil_community_hubs SET custom_invite_vanity = NULL WHERE id = $1', [h.id]);
                    } else if (vanityLower) {
                        seenCodes.add(vanityLower);
                    }
                }

                await ds.query(`
                    CREATE UNIQUE INDEX IF NOT EXISTS idx_community_hubs_invite_code_uniq
                        ON anticeil_community_hubs (LOWER(invite_code))
                        WHERE invite_code IS NOT NULL AND id != 'anticeil';
                    CREATE UNIQUE INDEX IF NOT EXISTS idx_community_hubs_vanity_uniq
                        ON anticeil_community_hubs (LOWER(custom_invite_vanity))
                        WHERE custom_invite_vanity IS NOT NULL AND TRIM(custom_invite_vanity) != '';
                    CREATE UNIQUE INDEX IF NOT EXISTS idx_community_invites_code_uniq
                        ON anticeil_community_invites (LOWER(code));
                `);
            } catch (inviteMigErr) {
                app.log.warn({ err: inviteMigErr }, '[Community API] Invite uniqueness migration warning');
            }
try {
                const hubs = await ds.query('SELECT id, name, platform_id FROM anticeil_community_hubs WHERE id != $1', ['anticeil']);
                for (const h of hubs || []) {
                    const chs = await ds.query('SELECT type FROM anticeil_community_channels WHERE hub_id = $1', [h.id]);
                    const types = (chs || []).map(c => c.type || 'text');
                    const platId = h.platform_id || (await __engineCtx.resolvePlatformId({}, ds));
                    if (!types.includes('voice')) {
                        const voiceId = `ch-${Date.now().toString(36)}-voice-${Math.random().toString(36).slice(2, 6)}`;
                        await ds.query(
                            'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING',
                            [voiceId, 'General Voice', 'Saluran suara dan video', 'CHANNELS', h.id, false, platId, 'voice', false]
                        );
                    }
                    if (!types.includes('forum')) {
                        const forumId = `ch-${Date.now().toString(36)}-forum-${Math.random().toString(36).slice(2, 6)}`;
                        await ds.query(
                            'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING',
                            [forumId, 'forum-diskusi', 'Ruang diskusi terorganisir', 'CHANNELS', h.id, false, platId, 'forum', false]
                        );
                    }
                }
            } catch (seedChErr) {}
try {
                const defaultPlat = await __engineCtx.resolvePlatformId({}, ds);
                await ds.query(`UPDATE anticeil_community_channels SET platform_id = $1 WHERE platform_id IS NULL`, [defaultPlat]);
                await ds.query(`UPDATE anticeil_community_hubs SET platform_id = $1 WHERE platform_id IS NULL`, [defaultPlat]);
            } catch (cleanErr) {}
try {
                await ensureBoostLedgerSchema();
            } catch (boostSchemaErr) {
                app.log.warn({ err: boostSchemaErr }, '[Community API] Boost ledger migration warning');
            }
__engineCtx.dbReady = true;
    }
async function ensureTables() {
        await __engineCtx.ensureKvHydrated();
        if (__engineCtx.dbReady) return;
        const ds = await __engineCtx.getDb();
        if (!ds) return;
                try {
            await __engineCtx.ensureTablesCoreSchema(ds);
            await __engineCtx.ensureTablesExtendedSchema(ds);
            await ensureTablesMigrations(ds);
        } catch (err) {
            app.log.warn({ err }, '[Community API] Database initialization warning, using in-memory');
        }
    }
ensureTables().catch(() => {});
function formatChannelRow(r, resolvedTypeOverride) {
        const resolvedType = resolvedTypeOverride || ((r.type && r.type !== 'text') ? r.type : (
            ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('voice') ? 'voice' :
            ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('forum') || ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('diskusi') ? 'forum' :
            ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('kanban') ? 'kanban' : (r.type || 'text')
        ));
        let overwrites = [];
        if (r.permission_overwrites ?? r.permissionOverwrites) {
            const rawOv = r.permission_overwrites ?? r.permissionOverwrites;
            try {
                overwrites = typeof rawOv === 'string' ? JSON.parse(rawOv) : rawOv;
            } catch {}
        }
        const avatarVal = r.avatar_url ?? r.avatar ?? r.iconUrl ?? undefined;
        return {
            id: r.id,
            name: r.name,
            description: r.description || '',
            category: r.category || 'CHANNELS',
            hubId: r.hub_id || r.hubId || 'anticeil',
            colonyId: r.hub_id || r.colonyId || 'anticeil',
            categoryId: (r.category_id ?? r.categoryId) || undefined,
            categoryName: (r.category_name ?? r.categoryName) || undefined,
            type: resolvedType,
            isPrivate: Boolean(r.is_private ?? r.isPrivate),
            isDirectMessage: Boolean(r.is_direct_message ?? r.isDirectMessage),
            dmUserId: (r.dm_user_id ?? r.dmUserId) || undefined,
            slowmode: r.slowmode !== undefined && r.slowmode !== null ? Number(r.slowmode) : 0,
            contentVisibility: (r.content_visibility ?? r.contentVisibility) || 'default',
            isAnnouncement: Boolean(r.is_announcement ?? r.isAnnouncement) || resolvedType === 'announcement',
            defaultAutoArchiveDuration: (r.default_auto_archive_duration ?? r.defaultAutoArchiveDuration) !== undefined && (r.default_auto_archive_duration ?? r.defaultAutoArchiveDuration) !== null
                ? Number(r.default_auto_archive_duration ?? r.defaultAutoArchiveDuration)
                : 1440,
            userLimit: (r.user_limit ?? r.userLimit) !== undefined && (r.user_limit ?? r.userLimit) !== null
                ? Number(r.user_limit ?? r.userLimit)
                : undefined,
            bitrate: (r.bitrate) !== undefined && (r.bitrate) !== null ? Number(r.bitrate) : undefined,
            ...(avatarVal ? { avatar: avatarVal, iconUrl: avatarVal } : {}),
            permissionOverwrites: Array.isArray(overwrites) ? overwrites : []
        };
    }
const getChannelsHandler = async (req) => {
        await ensureTables();
        const ds = await __engineCtx.getDb();
        const hubId = req.query?.hubId || req.query?.colonyId;
        const platformId = await __engineCtx.resolvePlatformId(req, ds);
        if (ds && __engineCtx.dbReady) {
            try {
                let rows;
                if (hubId) {
                    rows = await ds.query('SELECT * FROM anticeil_community_channels WHERE hub_id = $1 ORDER BY created_at ASC', [hubId]);
                } else {
                    rows = await ds.query('SELECT * FROM anticeil_community_channels ORDER BY created_at ASC');
                }
                
                rows = rows || [];
                // Deduplicate existing channels by (hub_id, type, name) keeping the earliest created one
                const seenTypes = new Map();
                for (const r of rows) {
                    const hId = r.hub_id || 'anticeil';
                    const resolvedType = (r.type && r.type !== 'text') ? r.type : (
                        ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('voice') ? 'voice' :
                        ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('forum') || ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('diskusi') ? 'forum' :
                        ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('kanban') ? 'kanban' : (r.type || 'text')
                    );
                    const key = `${hId}:${resolvedType}:${(r.name || '').trim().toLowerCase()}`;
                    if (!seenTypes.has(key)) {
                        seenTypes.set(key, { ...r, type: resolvedType });
                    }
                }
                rows = Array.from(seenTypes.values());

                // If a specific server has no channels yet, auto-create 1 text (general) + 1 voice (General)
                if (hubId && hubId !== 'anticeil') {
                    const serverRows = rows.filter(r => (r.hub_id || 'anticeil') === hubId);
                    if (serverRows.length === 0) {
                        const defaultChId = `ch-${hubId}-general`;
                        const defaultText = {
                            id: defaultChId,
                            name: 'general',
                            description: 'Saluran obrolan umum',
                            category: 'CHANNELS',
                            hub_id: hubId,
                            is_direct_message: false,
                            platform_id: platformId,
                            type: 'text',
                            is_private: false
                        };
                        try {
                            await ds.query(
                                'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING',
                                [defaultText.id, defaultText.name, defaultText.description, defaultText.category, defaultText.hub_id, false, platformId, 'text', false]
                            );
                            rows.unshift(defaultText);
                        } catch (e) {}

                        const voiceChId = `ch-${hubId}-voice`;
                        const defaultVoice = {
                            id: voiceChId,
                            name: 'General',
                            description: 'Saluran suara dan video',
                            category: 'CHANNELS',
                            hub_id: hubId,
                            is_direct_message: false,
                            platform_id: platformId,
                            type: 'voice',
                            is_private: false
                        };
                        try {
                            await ds.query(
                                'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING',
                                [defaultVoice.id, defaultVoice.name, defaultVoice.description, defaultVoice.category, defaultVoice.hub_id, false, platformId, 'voice', false]
                            );
                            rows.push(defaultVoice);
                        } catch (e) {}
                    }
                }

                return (rows || []).map(r => formatChannelRow(r));
            } catch (e) {}
        }
        let filtered = __engineCtx.memoryChannels.filter(c => !hubId || c.hubId === hubId || c.colonyId === hubId);
        if (hubId && hubId !== 'anticeil') {
            const types = filtered.map(c => c.type || 'text');
            if (filtered.length === 0) {
                const gen = {
                    id: `ch-${Date.now().toString(36)}-general`,
                    name: 'general',
                    description: 'Saluran obrolan umum',
                    category: 'CHANNELS',
                    hubId: hubId,
                    colonyId: hubId,
                    type: 'text',
                    isPrivate: false,
                    isDirectMessage: false
                };
                __engineCtx.memoryChannels.push(gen);
                filtered.push(gen);
            }
            if (!types.includes('voice')) {
                const genV = {
                    id: `ch-${Date.now().toString(36)}-voice-${Math.random().toString(36).slice(2, 6)}`,
                    name: 'General Voice',
                    description: 'Saluran suara dan video',
                    category: 'CHANNELS',
                    hubId: hubId,
                    colonyId: hubId,
                    type: 'voice',
                    isPrivate: false,
                    isDirectMessage: false
                };
                __engineCtx.memoryChannels.push(genV);
                filtered.push(genV);
            }
            if (!types.includes('forum')) {
                const genF = {
                    id: `ch-${Date.now().toString(36)}-forum-${Math.random().toString(36).slice(2, 6)}`,
                    name: 'forum-diskusi',
                    description: 'Ruang diskusi terorganisir',
                    category: 'CHANNELS',
                    hubId: hubId,
                    colonyId: hubId,
                    type: 'forum',
                    isPrivate: false,
                    isDirectMessage: false
                };
                __engineCtx.memoryChannels.push(genF);
                filtered.push(genF);
            }
        }
        return filtered;
    };
const MAX_COLONY_CHANNELS = 500;
const MAX_COLONY_ROLES = 250;
const MAX_VOICE_USERS_MESH = 25;
const MAX_STAGE_LISTENERS_MESH = 100;
function clampChannelUserLimit(type, userLimit) {
        if (typeof userLimit !== 'number' || !Number.isFinite(userLimit)) return undefined;
        const normalized = Math.max(0, Math.floor(userLimit));
        if (normalized === 0) return 0;
        if (type === 'voice') return Math.min(normalized, MAX_VOICE_USERS_MESH);
        if (type === 'stage') return Math.min(normalized, MAX_STAGE_LISTENERS_MESH);
        return normalized;
    }
const createChannelHandler = async (req, reply) => {
        await ensureTables();
        const body = req.body || {};
        const { name, description = '', category = 'CHANNELS', type = 'text', isPrivate = false } = body;
        const targetHubId = body.hubId || body.colonyId || 'anticeil';
        const perm = await __engineCtx.requireHubPerm(req, reply, targetHubId, 'manage_colony');
        if (!perm) return;
        const targetCategoryId = body.categoryId || null;
        const targetCategoryName = body.categoryName || null;
        if (!name) {
            return reply.status(400).send({ message: 'Channel name is required' });
        }
        const ds = await __engineCtx.getDb();
        let existingCount = __engineCtx.memoryChannels.filter(c => (c.hubId === targetHubId || c.colonyId === targetHubId) && !c.isDirectMessage && !c.isGroupDm).length;
        if (ds && __engineCtx.dbReady) {
            try {
                const cntRows = await ds.query(
                    'SELECT COUNT(*)::int AS cnt FROM anticeil_community_channels WHERE hub_id = $1 AND (is_direct_message = false OR is_direct_message IS NULL)',
                    [targetHubId]
                );
                if (cntRows && cntRows[0]) existingCount = Math.max(existingCount, Number(cntRows[0].cnt || 0));
            } catch (e) {}
        }
        if (existingCount >= MAX_COLONY_CHANNELS) {
            return reply.status(400).send({
                error: 'COLONY_CHANNEL_LIMIT_REACHED',
                message: `Maksimal ${MAX_COLONY_CHANNELS} channel per Colony telah tercapai.`,
            });
        }
        const clampedUserLimit = clampChannelUserLimit(type, body.userLimit);
        const platformId = await __engineCtx.resolvePlatformId(req, ds);
        const cleanName = type === 'voice' 
            ? name.trim() 
            : (name.toLowerCase().replace(/[^a-z0-9-_]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || `channel-${Date.now()}`);
        const id = `ch-${Date.now().toString(36)}-${type}-${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 20) || 'ch'}`;
        const normalizedOverwrites = Array.isArray(body.permissionOverwrites)
            ? body.permissionOverwrites
            : (body.permissionOverwrites && typeof body.permissionOverwrites === 'object' ? body.permissionOverwrites : []);
        const newChannel = {
            id,
            name: cleanName,
            description,
            category,
            hubId: targetHubId,
            colonyId: targetHubId,
            categoryId: targetCategoryId,
            categoryName: targetCategoryName,
            type,
            isPrivate: Boolean(isPrivate),
            isDirectMessage: false,
            slowmode: typeof body.slowmode === 'number' ? body.slowmode : 0,
            contentVisibility: body.contentVisibility || 'default',
            isAnnouncement: Boolean(body.isAnnouncement || type === 'announcement'),
            defaultAutoArchiveDuration: typeof body.defaultAutoArchiveDuration === 'number' ? body.defaultAutoArchiveDuration : 1440,
            ...(clampedUserLimit !== undefined ? { userLimit: clampedUserLimit } : {}),
            ...(typeof body.bitrate === 'number' ? { bitrate: body.bitrate } : {}),
            ...(normalizedOverwrites && (Array.isArray(normalizedOverwrites) ? normalizedOverwrites.length > 0 : Object.keys(normalizedOverwrites).length > 0)
                ? { permissionOverwrites: normalizedOverwrites }
                : {}),
        };

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private, category_id, category_name, slowmode, content_visibility, is_announcement, default_auto_archive_duration, user_limit, bitrate, permission_overwrites) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) ON CONFLICT (id) DO UPDATE SET name=$2, description=$3, type=$8, is_private=$9, category_id=$10, category_name=$11, slowmode=$12, content_visibility=$13, is_announcement=$14, default_auto_archive_duration=$15, user_limit=$16, bitrate=$17, permission_overwrites=$18',
                    [id, cleanName, description, category, targetHubId, false, platformId, type, Boolean(isPrivate), targetCategoryId, targetCategoryName, newChannel.slowmode, newChannel.contentVisibility, newChannel.isAnnouncement, newChannel.defaultAutoArchiveDuration, clampedUserLimit ?? 0, typeof body.bitrate === 'number' ? body.bitrate : 64000, JSON.stringify(normalizedOverwrites || [])]
                );
            } catch (e) {}
        }
        __engineCtx.memoryChannels.push(newChannel);
        await persistCoreStoreKv('channels', __engineCtx.memoryChannels);
        if (targetHubId && targetHubId !== 'anticeil') {
            await __engineCtx.auditAction(req, ds, targetHubId, 'CHANNEL_CREATED', `#${cleanName}`, {
                _targetId: id,
                type,
                isPrivate: Boolean(isPrivate),
                categoryName: targetCategoryName || category,
            });
        }
        if (app.io) {
            app.io.emit('COMMUNITY_CHANNEL_CREATED', newChannel);
        }
        return newChannel;
    };
    Object.assign(__engineCtx, { ensureTables, formatChannelRow, getChannelsHandler, MAX_COLONY_ROLES, clampChannelUserLimit, createChannelHandler });
}

module.exports = { registerChunk004 };
