"use strict";
const { isUserBannedFromHub } = require(".././moderation.service");
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk026(app, __engineCtx) {
const updateRoleHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId, roleId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony', { require2faCheck: true });
        if (!perm) return;
        const { name, color, permissions, position, hoist, mentionable, icon, style, requirements } = req.body || {};

        let updatedRole = null;
        if (ds && __engineCtx.dbReady) {
            try {
                const permsJson = permissions !== undefined ? (typeof permissions === 'string' ? permissions : JSON.stringify(permissions)) : null;
                const reqsJson = requirements !== undefined ? (typeof requirements === 'string' ? requirements : JSON.stringify(requirements)) : null;
                const iconProvided = icon !== undefined;
                await ds.query(`
                    UPDATE anticeil_community_roles
                    SET name = COALESCE($1, name),
                        color = COALESCE($2, color),
                        permissions = CASE WHEN $3 IS NOT NULL THEN $3 ELSE permissions END,
                        position = COALESCE($4, position),
                        hoist = COALESCE($7, hoist),
                        mentionable = COALESCE($8, mentionable),
                        icon = CASE WHEN $9::boolean THEN NULLIF($10::text, '') ELSE icon END,
                        style = COALESCE($11, style),
                        requirements = CASE WHEN $12 IS NOT NULL THEN $12 ELSE requirements END
                    WHERE hub_id = $5 AND id = $6
                `, [
                    name || null,
                    color || null,
                    permsJson,
                    position !== undefined && position !== null ? position : null,
                    hubId,
                    roleId,
                    typeof hoist === 'boolean' ? hoist : null,
                    typeof mentionable === 'boolean' ? mentionable : null,
                    iconProvided,
                    icon ?? '',
                    style || null,
                    reqsJson,
                ]);

                let rows = await ds.query('SELECT * FROM anticeil_community_roles WHERE hub_id = $1 AND id = $2', [hubId, roleId]);
                if (!rows || rows.length === 0) {
                    await ds.query(`
                        INSERT INTO anticeil_community_roles (id, hub_id, name, color, permissions, position, hoist, mentionable, icon, style, requirements)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                        ON CONFLICT (id) DO UPDATE
                        SET name = COALESCE(EXCLUDED.name, anticeil_community_roles.name),
                            color = COALESCE(EXCLUDED.color, anticeil_community_roles.color),
                            permissions = COALESCE(EXCLUDED.permissions, anticeil_community_roles.permissions),
                            position = COALESCE(EXCLUDED.position, anticeil_community_roles.position),
                            hoist = COALESCE(EXCLUDED.hoist, anticeil_community_roles.hoist),
                            mentionable = COALESCE(EXCLUDED.mentionable, anticeil_community_roles.mentionable),
                            icon = COALESCE(EXCLUDED.icon, anticeil_community_roles.icon),
                            style = COALESCE(EXCLUDED.style, anticeil_community_roles.style),
                            requirements = COALESCE(EXCLUDED.requirements, anticeil_community_roles.requirements)
                    `, [
                        roleId,
                        hubId,
                        name || (roleId === 'everyone' ? '@everyone' : 'Role'),
                        color || '#6366f1',
                        permsJson || JSON.stringify(['SEND_MESSAGES']),
                        position !== undefined && position !== null ? position : 0,
                        Boolean(hoist),
                        mentionable !== false,
                        icon || null,
                        style || 'solid',
                        reqsJson || '{}',
                    ]);
                    rows = await ds.query('SELECT * FROM anticeil_community_roles WHERE hub_id = $1 AND id = $2', [hubId, roleId]);
                }
                if (rows && rows.length > 0) {
                    const r = rows[0];
                    let parsedPerms = ['SEND_MESSAGES'];
                    let parsedReqs = {};
                    try { parsedPerms = typeof r.permissions === 'string' ? JSON.parse(r.permissions) : (r.permissions || ['SEND_MESSAGES']); } catch (e) {}
                    try { parsedReqs = typeof r.requirements === 'string' ? JSON.parse(r.requirements) : (r.requirements || {}); } catch (e) {}
                    updatedRole = {
                        id: r.id,
                        hubId: r.hub_id,
                        name: r.name,
                        color: r.color || '#6366f1',
                        permissions: parsedPerms,
                        position: r.position || 0,
                        hoist: Boolean(r.hoist),
                        mentionable: r.mentionable !== false,
                        icon: r.icon || undefined,
                        style: r.style || 'solid',
                        requirements: parsedReqs,
                    };
                }
            } catch (e) {}
        }
        if (!updatedRole) {
            if (!__engineCtx.memoryRoles[hubId]) __engineCtx.memoryRoles[hubId] = [];
            let r = __engineCtx.memoryRoles[hubId].find(x => x.id === roleId);
            if (!r) {
                r = {
                    id: roleId,
                    hubId,
                    name: name || 'Role',
                    color: color || '#6366f1',
                    permissions: permissions || ['SEND_MESSAGES'],
                    position: position || 0,
                    hoist: Boolean(hoist),
                    mentionable: mentionable !== false,
                    icon: icon || undefined,
                    style: style || 'solid',
                    requirements: requirements || {},
                };
                __engineCtx.memoryRoles[hubId].push(r);
            } else {
                if (name) r.name = name;
                if (color) r.color = color;
                if (permissions) r.permissions = permissions;
                if (position !== undefined) r.position = position;
                if (hoist !== undefined) r.hoist = Boolean(hoist);
                if (mentionable !== undefined) r.mentionable = Boolean(mentionable);
                if (icon !== undefined) r.icon = icon || undefined;
                if (style !== undefined) r.style = style || 'solid';
                if (requirements !== undefined) r.requirements = requirements || {};
            }
            updatedRole = r;
        }
        await persistCoreStoreKv('roles', __engineCtx.memoryRoles);
        await __engineCtx.auditAction(req, ds, hubId, 'ROLE_UPDATED', updatedRole?.name || name || roleId, { _targetId: roleId, color, permissions });
        if (app.io) app.io.emit('COMMUNITY_ROLE_UPDATED', { hubId, role: updatedRole });
        return reply.send(updatedRole);
    };
const deleteRoleHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId, roleId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony', { require2faCheck: true });
        if (!perm) return;
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_community_roles WHERE hub_id = $1 AND id = $2', [hubId, roleId]);
            } catch (e) {}
        }
        if (__engineCtx.memoryRoles[hubId]) {
            __engineCtx.memoryRoles[hubId] = __engineCtx.memoryRoles[hubId].filter(r => r.id !== roleId);
            await persistCoreStoreKv('roles', __engineCtx.memoryRoles);
        }
        await __engineCtx.auditAction(req, ds, hubId, 'ROLE_DELETED', roleId, { _targetId: roleId });
        if (app.io) app.io.emit('COMMUNITY_ROLE_DELETED', { hubId, roleId });
        return { success: true, id: roleId };
    };
const resolveInviteHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const rawCode = String(req.params?.code || '').trim();
        if (!rawCode) {
            return reply.status(400).send({ valid: false, errorCode: 'INVALID_CODE', message: 'Kode undangan wajib diisi.' });
        }

        try {
            const target = await __engineCtx.resolveInviteTarget(ds, rawCode);
            if (!target || !target.hub) {
                return reply.status(404).send({
                    valid: false,
                    errorCode: 'INVITE_NOT_FOUND',
                    message: 'Kode undangan tidak ditemukan, kedaluwarsa, atau sudah dicabut.',
                });
            }

            const { hub: h, invite, kind } = target;
            const pauseState = await __engineCtx.getColonyInvitePauseState(ds, h.id, h);
            let membersCount = 1;
            let alreadyMember = false;
            let isBanned = false;
            const reqUserId = __engineCtx.getReqUserId(req);
            const modCtx = __engineCtx.buildModerationCtx(ds);

            if (ds && __engineCtx.dbReady) {
                const countRows = await ds.query(
                    'SELECT COUNT(DISTINCT user_id)::int as cnt FROM anticeil_community_members WHERE hub_id = $1',
                    [h.id]
                );
                membersCount = Math.max(Number(countRows?.[0]?.cnt || 0), 1);

                if (reqUserId && reqUserId !== 'default-user') {
                    const [memRows, banCheck] = await Promise.all([
                        ds.query('SELECT 1 FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1', [h.id, reqUserId]),
                        isUserBannedFromHub(modCtx, h.id, reqUserId),
                    ]);
                    alreadyMember = Boolean((h.owner_id && h.owner_id === reqUserId) || (memRows && memRows.length > 0));
                    isBanned = banCheck.banned;
                }
            } else {
                const memMap = __engineCtx.memoryHubMembers[h.id] || {};
                membersCount = Math.max(Object.keys(memMap).length, 1);
                if (reqUserId && reqUserId !== 'default-user') {
                    alreadyMember = Boolean((h.ownerId && h.ownerId === reqUserId) || memMap[reqUserId]);
                    const banCheck = await isUserBannedFromHub(modCtx, h.id, reqUserId);
                    isBanned = banCheck.banned;
                }
            }

            const expIso = invite?.expires_at || invite?.expiresAt || null;
            const isExpired = Boolean(expIso && new Date(expIso).getTime() <= Date.now());
            const maxUsesVal = Number(invite?.max_uses ?? invite?.maxUses ?? 0);
            const usesVal = Number(invite?.uses ?? 0);
            const isMaxed = Boolean(invite && maxUsesVal > 0 && usesVal >= maxUsesVal);

            let errorCode = null;
            let message = null;
            if (isBanned) {
                errorCode = 'USER_BANNED';
                message = 'Anda diblokir dari colony ini.';
            } else if (!alreadyMember && pauseState.paused) {
                errorCode = 'INVITES_PAUSED';
                message = pauseState.reason;
            } else if (isExpired) {
                errorCode = 'INVITE_EXPIRED';
                message = 'Tautan undangan ini sudah kedaluwarsa.';
            } else if (isMaxed) {
                errorCode = 'INVITE_MAX_USES';
                message = 'Batas pemakaian tautan undangan ini sudah habis.';
            }

            return reply.send({
                valid: !errorCode,
                code: invite?.code || (kind === 'vanity' ? h.custom_invite_vanity : h.invite_code) || rawCode,
                kind,
                colony: __engineCtx.formatHubSummary(h, membersCount, alreadyMember ? 'member' : 'guest'),
                inviterName: invite?.inviter_name || invite?.inviterName || `${h.name} (Colony Link)`,
                uses: usesVal,
                maxUses: maxUsesVal,
                expiresAt: expIso,
                isPaused: pauseState.paused,
                alreadyMember,
                isBanned,
                errorCode,
                message,
            });
        } catch (e) {
            console.error('[resolveInviteHandler] Error:', e);
            return reply.status(500).send({ valid: false, errorCode: 'INTERNAL_ERROR', message: 'Gagal memvalidasi kode undangan.' });
        }
    };
const getInvitesHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        if (!hubId || hubId === 'anticeil') {
            return [];
        }
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_community_invites WHERE hub_id = $1 ORDER BY created_at DESC',
                    [hubId]
                );
                return (rows || []).map(r => ({
                    id: r.id,
                    hubId: r.hub_id,
                    colonyId: r.hub_id,
                    code: r.code,
                    inviterId: r.inviter_id || null,
                    inviterName: r.inviter_name || 'Anggota',
                    channelId: r.channel_id || null,
                    uses: Number(r.uses || 0),
                    maxUses: Number(r.max_uses || 0),
                    expiresAt: r.expires_at || null,
                    createdAt: r.created_at,
                }));
            } catch (e) {
                console.error('[getInvitesHandler] Error:', e);
                return reply.status(500).send({ error: 'Gagal memuat daftar undangan' });
            }
        }
        return Array.isArray(__engineCtx.memoryInvites[hubId]) ? __engineCtx.memoryInvites[hubId] : [];
    };
    Object.assign(__engineCtx, { updateRoleHandler, deleteRoleHandler, resolveInviteHandler, getInvitesHandler });
}

module.exports = { registerChunk026 };
