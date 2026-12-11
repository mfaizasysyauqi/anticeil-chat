"use strict";
const { queryColonyAuditLogs } = require(".././notifications-audit.service");
const { normalizeSafetySettings, buildSafetyUpdateChanges, loadColonySafetyContext, assertColonyModerationPermission, evaluateColonySafetyContent } = require(".././moderation.service");
const { persistCoreStoreKv, listApplicationsKv, upsertApplicationKv } = require(".././kv-parity.service");

function registerChunk015(app, __engineCtx) {
const updateHubSafetyHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, targetHubId, 'manage_colony', { require2faCheck: true });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }

        const prevCtx = await loadColonySafetyContext(modCtx, { hubId: targetHubId });
        const safetyPayload = normalizeSafetySettings(req.body || {});

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    `UPDATE anticeil_community_hubs 
                     SET safety_settings = $1, updated_at = NOW() 
                     WHERE id = $2`,
                    [JSON.stringify(safetyPayload), targetHubId]
                );
            } catch (e) {}
        }

        const idx = __engineCtx.memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0) {
            __engineCtx.memoryHubs[idx].safetySettings = safetyPayload;
        }
        await __engineCtx.kvSet(`colony_safety_${targetHubId}`, safetyPayload);
        await persistCoreStoreKv('hubs', __engineCtx.memoryHubs);

        const { changes, summaryFields } = buildSafetyUpdateChanges(prevCtx.safety, safetyPayload);
        await __engineCtx.auditAction(req, ds, targetHubId, 'SAFETY_SETTINGS_UPDATED', await __engineCtx.resolveHubDisplayName(ds, targetHubId), {
            _targetId: targetHubId,
            changes,
            summaryFields,
            captchaOnJoin: safetyPayload.raidProtection.captchaOnJoin,
            raidAlerts: safetyPayload.raidProtection.raidAlerts,
            autoPauseInvites: safetyPayload.raidProtection.autoPauseInvites,
            customKeywordsCount: safetyPayload.autoMod.customBlocklist.length,
            require2faModeration: safetyPayload.permissions.require2faModeration,
        });
        if (app.io) {
            app.io.emit('COMMUNITY_SAFETY_UPDATED', { hubId: targetHubId, safetySettings: safetyPayload });
        }
        return reply.send(safetyPayload);
    };
const testAutoModHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, targetHubId, 'manage_colony');
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        const body = req.body || {};
        const decision = await evaluateColonySafetyContent(modCtx, {
            hubId: targetHubId,
            channelId: body.channelId || null,
            senderId: 'simulator_member',
            senderName: 'Simulasi Anggota',
            senderRole: body.senderRole || 'member',
            content: String(body.content || ''),
            attachments: Array.isArray(body.attachments) ? body.attachments : [],
            draftSafety: body.draftSafety || undefined,
            dryRun: true,
        });
        return reply.send(
            decision.allowed
                ? { allowed: true }
                : { allowed: false, rule: decision.rule, matchedKeyword: decision.matchedKeyword, reason: decision.message }
        );
    };
const getHubSafetyIncidentsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const safetyActions = [
            'AUTOMOD_BLOCK',
            'SAFETY_SETTINGS_UPDATED',
            'RAID_ALERT',
            'INVITES_PAUSED',
            'INVITES_RESUMED',
            'MEMBER_WARN',
            'MODERATOR_WARN',
            'MESSAGE_REPORTED',
            'REPORT_RESOLVED',
            'MEMBER_TIMEOUT',
            'MEMBER_BAN',
            'MEMBER_PRUNE',
        ];
        const { items } = await queryColonyAuditLogs({
            ds,
            dbReady: __engineCtx.dbReady,
            memoryAuditLog: __engineCtx.memoryAuditLog,
            memoryHubs: __engineCtx.memoryHubs,
            hubId: targetHubId,
            limit: 100,
            offset: 0,
        });
        const safetySet = new Set(safetyActions);
        return reply.send((items || []).filter(r => safetySet.has(r.action)));
    };
const getHubTagHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;

        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT server_tag FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                if (rows && rows.length > 0 && rows[0].server_tag) {
                    const parsed = typeof rows[0].server_tag === 'string' ? JSON.parse(rows[0].server_tag) : rows[0].server_tag;
                    if (parsed && parsed.name) return reply.send(parsed);
                }
            } catch (e) {}
        }
        const kvTag = await __engineCtx.kvGet(`colony_tag_${targetHubId}`, null);
        if (kvTag?.name) return reply.send(kvTag);
        const memHub = __engineCtx.memoryHubs.find((h) => h.id === targetHubId);
        if (memHub?.serverTag?.name) return reply.send(memHub.serverTag);
        return reply.send({ name: 'ATLA', badge: 'sword', color: '#14b8a6' });
    };
const updateHubTagHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const tagPayload = req.body || {};

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    `UPDATE anticeil_community_hubs 
                     SET server_tag = $1, updated_at = NOW() 
                     WHERE id = $2`,
                    [JSON.stringify(tagPayload), targetHubId]
                );
            } catch (e) {}
        }

        const idx = __engineCtx.memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0) {
            __engineCtx.memoryHubs[idx].serverTag = tagPayload;
        }
        await __engineCtx.kvSet(`colony_tag_${targetHubId}`, tagPayload);
        await persistCoreStoreKv('hubs', __engineCtx.memoryHubs);

        await __engineCtx.auditAction(req, ds, targetHubId, 'SERVER_TAG_UPDATED', tagPayload?.name || await __engineCtx.resolveHubDisplayName(ds, targetHubId), { _targetId: targetHubId, tag: tagPayload?.name, badge: tagPayload?.badge });
        if (app.io) {
            app.io.emit('COMMUNITY_TAG_UPDATED', { hubId: targetHubId, serverTag: tagPayload });
            app.io.emit('COMMUNITY_HUB_UPDATED', { id: targetHubId, serverTag: tagPayload });
        }
        return reply.send({ success: true, serverTag: tagPayload });
    };
const getHubAccessHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;

        const defaultAccess = {
            joinMethod: 'invite_only',
            ageRestricted: false,
            rulesEnabled: true,
            rules: [
                'Be civil and respectful to all members.',
                'No spamming, advertising, or self-promotion without permission.',
                'Keep discussions in relevant channels.'
            ],
            questions: [
                'Kenapa Anda ingin bergabung dengan komunitas ini?',
                'Dari mana Anda mengetahui server kami?'
            ]
        };

        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT access_settings FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                if (rows && rows.length > 0 && rows[0].access_settings) {
                    const parsed = typeof rows[0].access_settings === 'string' ? JSON.parse(rows[0].access_settings) : rows[0].access_settings;
                    const qs = parsed.screeningQuestions || parsed.questions || defaultAccess.questions;
                    return reply.send({ ...defaultAccess, ...parsed, questions: qs, screeningQuestions: qs });
                }
            } catch (e) {}
        }
        const kvAccess = await __engineCtx.kvGet(`colony_access_${targetHubId}`, null);
        const memAccessHub = __engineCtx.memoryHubs.find(h => h.id === targetHubId);
        const merged = kvAccess || memAccessHub?.accessSettings;
        if (merged) {
            const qs = merged.screeningQuestions || merged.questions || defaultAccess.questions;
            return reply.send({ ...defaultAccess, ...merged, questions: qs, screeningQuestions: qs });
        }
        return reply.send({ ...defaultAccess, screeningQuestions: defaultAccess.questions });
    };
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
    Object.assign(__engineCtx, { updateHubSafetyHandler, testAutoModHandler, getHubSafetyIncidentsHandler, getHubTagHandler, updateHubTagHandler, getHubAccessHandler, updateHubAccessHandler, getHubApplicationsHandler, createHubApplicationHandler, approveHubApplicationHandler, rejectHubApplicationHandler });
}

module.exports = { registerChunk015 };
