"use strict";
const { persistCoreStoreKv, listApplicationsKv, upsertApplicationKv } = require(".././kv-parity.service");

function registerChunk021(app, __engineCtx) {
const updateHubAccessHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const rawAccessBody = req.body || {};
        const syncedQuestions = rawAccessBody.screeningQuestions || rawAccessBody.questions;
        const accessPayload = {
            ...rawAccessBody,
            ...(syncedQuestions ? { questions: syncedQuestions, screeningQuestions: syncedQuestions } : {}),
        };
        const derivedPublic = accessPayload.joinMethod === 'discoverable';
        const derivedVis = derivedPublic ? 'public' : 'private';

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    `UPDATE anticeil_community_hubs 
                     SET access_settings = $1, is_public = $2, visibility = $3, updated_at = NOW() 
                     WHERE id = $4`,
                    [JSON.stringify(accessPayload), derivedPublic, derivedVis, targetHubId]
                );
            } catch (e) {}
        }

        const idx = __engineCtx.memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0) {
            __engineCtx.memoryHubs[idx].accessSettings = accessPayload;
            __engineCtx.memoryHubs[idx].ageRestricted = Boolean(accessPayload.ageRestricted);
            __engineCtx.memoryHubs[idx].isPublic = derivedPublic;
            __engineCtx.memoryHubs[idx].visibility = derivedVis;
        } else if (targetHubId) {
            __engineCtx.memoryHubs.push({
                id: targetHubId,
                name: targetHubId,
                accessSettings: accessPayload,
                ageRestricted: Boolean(accessPayload.ageRestricted),
                isPublic: derivedPublic,
                visibility: derivedVis,
            });
        }

        await __engineCtx.kvSet(`colony_access_${targetHubId}`, accessPayload);
        await persistCoreStoreKv('hubs', __engineCtx.memoryHubs);
        await __engineCtx.auditAction(req, ds, targetHubId, 'ACCESS_SETTINGS_UPDATED', await __engineCtx.resolveHubDisplayName(ds, targetHubId), { _targetId: targetHubId, visibility: derivedVis, isPublic: derivedPublic });
        if (app.io) {
            app.io.emit('COMMUNITY_ACCESS_UPDATED', { hubId: targetHubId, accessSettings: accessPayload });
            app.io.emit('COMMUNITY_HUB_UPDATED', { id: targetHubId, accessSettings: accessPayload, isPublic: derivedPublic, visibility: derivedVis });
        }
        return reply.send({ success: true, accessSettings: accessPayload, isPublic: derivedPublic, visibility: derivedVis });
    };
const getHubApplicationsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const perm = await __engineCtx.requireHubPerm(req, reply, targetHubId, 'kick_members');
        if (!perm) return;

        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_community_applications WHERE hub_id = $1 ORDER BY created_at DESC',
                    [targetHubId]
                );
                const list = (rows || []).map(r => ({
                    id: r.id,
                    hubId: r.hub_id,
                    userId: r.user_id,
                    userName: r.user_name,
                    userAvatar: r.user_avatar,
                    answers: typeof r.answers === 'string' ? JSON.parse(r.answers) : (r.answers || {}),
                    status: r.status,
                    createdAt: r.created_at
                }));
                return reply.send(list);
            } catch (e) {}
        }
        return reply.send(await listApplicationsKv(targetHubId));
    };
const createHubApplicationHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const callerId = __engineCtx.requireAuth(req, reply);
        if (!callerId) return;
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const userId = callerId;
        const userName = req.principal?.name || req.body?.userName || 'Calon Anggota';
        const userAvatar = req.body?.userAvatar || null;
        const answers = req.body?.answers || {};

        const appId = `app_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    `INSERT INTO anticeil_community_applications (id, hub_id, user_id, user_name, user_avatar, answers, status, created_at, updated_at)
                     VALUES ($1, $2, $3, $4, $5, $6, 'pending', NOW(), NOW())`,
                    [appId, targetHubId, userId, userName, userAvatar, JSON.stringify(answers)]
                );
            } catch (e) {}
        }

        const appItem = {
            id: appId,
            hubId: targetHubId,
            userId,
            userName,
            userAvatar,
            answers,
            status: 'pending',
            createdAt: new Date().toISOString()
        };

        await upsertApplicationKv(targetHubId, appItem);
        if (app.io) {
            app.io.emit('COMMUNITY_APPLICATION_SUBMITTED', appItem);
        }
        return reply.send({ success: true, application: appItem });
    };
const approveHubApplicationHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId, appId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const perm = await __engineCtx.requireHubPerm(req, reply, targetHubId, 'kick_members');
        if (!perm) return;

        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_community_applications WHERE id = $1 AND hub_id = $2 LIMIT 1',
                    [appId, targetHubId]
                );
                if (rows && rows.length > 0) {
                    const applicant = rows[0];
                    await ds.query(
                        'UPDATE anticeil_community_applications SET status = $1, updated_at = NOW() WHERE id = $2',
                        ['approved', appId]
                    );

                    const memId = `mem_${targetHubId}_${applicant.user_id}`;
                    await ds.query(
                        'INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (hub_id, user_id) DO NOTHING',
                        [memId, targetHubId, applicant.user_id, 'member', 'Anggota']
                    );

                    await __engineCtx.auditAction(req, ds, targetHubId, 'APPLICATION_APPROVED', applicant.user_name || appId, { _targetId: appId, appId });
                    if (app.io) {
                        app.io.emit('COMMUNITY_APPLICATION_RESOLVED', { hubId: targetHubId, appId, status: 'approved' });
                        app.io.emit('COMMUNITY_MEMBER_JOINED', { hubId: targetHubId, userId: applicant.user_id });
                    }
                    return reply.send({ success: true, message: 'Permohonan berhasil disetujui' });
                }
            } catch (e) {}
        }
        const apps = await listApplicationsKv(targetHubId);
        const applicant = apps.find(a => a.id === appId);
        if (!applicant) {
            return reply.status(404).send({ success: false, message: 'Permohonan tidak ditemukan' });
        }
        await upsertApplicationKv(targetHubId, { ...applicant, status: 'approved', updatedAt: new Date().toISOString() });
        if (!__engineCtx.memoryHubMembers[targetHubId]) __engineCtx.memoryHubMembers[targetHubId] = {};
        __engineCtx.memoryHubMembers[targetHubId][applicant.userId] = 'member';
        await persistCoreStoreKv('members', __engineCtx.memoryHubMembers);
        await __engineCtx.auditAction(req, ds, targetHubId, 'APPLICATION_APPROVED', applicant.userName || appId, { _targetId: appId, appId });
        if (app.io) {
            app.io.emit('COMMUNITY_APPLICATION_RESOLVED', { hubId: targetHubId, appId, status: 'approved' });
            app.io.emit('COMMUNITY_MEMBER_JOINED', { hubId: targetHubId, userId: applicant.userId });
        }
        return reply.send({ success: true, message: 'Permohonan berhasil disetujui' });
    };
const rejectHubApplicationHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId, appId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const perm = await __engineCtx.requireHubPerm(req, reply, targetHubId, 'kick_members');
        if (!perm) return;

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'UPDATE anticeil_community_applications SET status = $1, updated_at = NOW() WHERE id = $2',
                    ['rejected', appId]
                );
                await __engineCtx.auditAction(req, ds, targetHubId, 'APPLICATION_REJECTED', appId, { _targetId: appId, appId });
                if (app.io) {
                    app.io.emit('COMMUNITY_APPLICATION_RESOLVED', { hubId: targetHubId, appId, status: 'rejected' });
                }
                return reply.send({ success: true, message: 'Permohonan berhasil ditolak' });
            } catch (e) {}
        }
        const apps = await listApplicationsKv(targetHubId);
        const applicant = apps.find(a => a.id === appId);
        if (applicant) {
            await upsertApplicationKv(targetHubId, { ...applicant, status: 'rejected', updatedAt: new Date().toISOString() });
        }
        await __engineCtx.auditAction(req, ds, targetHubId, 'APPLICATION_REJECTED', applicant?.userName || appId, { _targetId: appId, appId });
        if (app.io) {
            app.io.emit('COMMUNITY_APPLICATION_RESOLVED', { hubId: targetHubId, appId, status: 'rejected' });
        }
        return reply.send({ success: true, message: 'Permohonan berhasil ditolak' });
    };
const getColonyAppsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;

        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_colony_apps WHERE hub_id = $1 ORDER BY installed_at DESC',
                    [targetHubId]
                );
                if (rows && rows.length > 0) {
                    const apps = rows.map(r => ({
                        id: r.app_id,
                        name: r.name,
                        description: r.description || '',
                        category: r.category || 'Utilities',
                        icon: r.icon,
                        banner: r.banner,
                        badge: r.badge,
                        verified: Boolean(r.verified),
                        slashCommands: r.slash_commands ? (typeof r.slash_commands === 'string' ? JSON.parse(r.slash_commands) : r.slash_commands) : [],
                        permissions: r.permissions ? (typeof r.permissions === 'string' ? JSON.parse(r.permissions) : r.permissions) : [],
                        allowedChannels: r.allowed_channels ? (typeof r.allowed_channels === 'string' ? JSON.parse(r.allowed_channels) : r.allowed_channels) : [],
                        settings: r.settings ? (typeof r.settings === 'string' ? JSON.parse(r.settings) : r.settings) : {},
                        enabled: r.enabled !== false,
                        installedBy: r.installed_by || 'Admin',
                        installedAt: r.installed_at
                    }));
                    return reply.send(apps);
                }

                // Fallback to installed_apps in anticeil_community_hubs
                const hubRows = await ds.query('SELECT installed_apps FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                if (hubRows && hubRows.length > 0 && hubRows[0].installed_apps) {
                    const parsed = typeof hubRows[0].installed_apps === 'string' ? JSON.parse(hubRows[0].installed_apps) : hubRows[0].installed_apps;
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        return reply.send(parsed);
                    }
                }
            } catch (e) {}
        }

        const kvApps = await __engineCtx.kvGet(`colony_apps_${targetHubId}`, null);
        if (Array.isArray(kvApps)) {
            return reply.send(kvApps);
        }
        const idx = __engineCtx.memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0 && Array.isArray(__engineCtx.memoryHubs[idx].installedApps)) {
            return reply.send(__engineCtx.memoryHubs[idx].installedApps);
        }
        return reply.send([]);
    };
    Object.assign(__engineCtx, { updateHubAccessHandler, getHubApplicationsHandler, createHubApplicationHandler, approveHubApplicationHandler, rejectHubApplicationHandler, getColonyAppsHandler });
}

module.exports = { registerChunk021 };
