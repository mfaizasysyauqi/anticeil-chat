"use strict";
const { resolveActorIdentity, queryColonyAuditLogs } = require(".././notifications-audit.service");
const { normalizeSafetySettings, buildSafetyUpdateChanges, loadColonySafetyContext, assertColonyModerationPermission, evaluateColonySafetyContent } = require(".././moderation.service");
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk020(app, __engineCtx) {
const testEngagementSystemMessageHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const hubId = req.params?.id || req.params?.hubId || req.params?.colonyId;
        const body = req.body || {};
        const kind = body.kind === 'boost' || body.kind === 'tips' ? body.kind : 'welcome';
        const hub = await __engineCtx.loadHubRecordById(ds, hubId);
        if (!hub) {
            return reply.status(404).send({ message: 'Colony tidak ditemukan' });
        }
        const actor = await resolveActorIdentity({
            req,
            ds,
            dbReady: __engineCtx.dbReady,
            getDbUserProfile: __engineCtx.getDbUserProfile,
            getReqUserId: __engineCtx.getReqUserId,
            fallbackName: 'Admin Colony',
        });
        const msg = await __engineCtx.dispatchColonySystemMessage(ds, {
            hub,
            kind,
            actorId: actor.actorId || 'system',
            actorName: actor.actorName,
            actorAvatar: actor.actorAvatar,
            boostsCount: hub.boostsCount || 1,
            boostTier: hub.boostTier || 1,
            explicitChannelId: body.systemChannelId || undefined,
            force: body.force !== undefined ? Boolean(body.force) : true,
        });
        if (!msg) {
            return reply.status(400).send({ message: 'Tidak ada saluran teks tujuan untuk mengirim pesan sistem.' });
        }
        return reply.status(201).send({ success: true, message: msg });
    };
const getHubOnboardingHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetId = id || hubId || colonyId;
        if (ds && __engineCtx.dbReady) {
            try {
                const res = await ds.query('SELECT onboarding FROM anticeil_community_hubs WHERE id = $1', [targetId]);
                if (res && res.length > 0 && res[0].onboarding) {
                    const parsed = typeof res[0].onboarding === 'string' ? JSON.parse(res[0].onboarding) : res[0].onboarding;
                    return reply.send(parsed);
                }
            } catch (e) {}
        }
        const kvOnb = await __engineCtx.kvGet(`colony_onboarding_${targetId}`, null);
        if (kvOnb) return reply.send(kvOnb);
        const hub = __engineCtx.memoryHubs.find(h => h.id === targetId);
        return reply.send(hub?.onboarding || { enabled: false });
    };
const updateHubOnboardingHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetId = id || hubId || colonyId;
        const onboarding = req.body || {};
        const onboardingJson = JSON.stringify(onboarding);

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'UPDATE anticeil_community_hubs SET onboarding = $1, updated_at = NOW() WHERE id = $2',
                    [onboardingJson, targetId]
                );
            } catch (e) {}
        }
        const idx = __engineCtx.memoryHubs.findIndex(h => h.id === targetId);
        if (idx >= 0) {
            __engineCtx.memoryHubs[idx].onboarding = onboarding;
        }
        await __engineCtx.kvSet(`colony_onboarding_${targetId}`, onboarding);
        await persistCoreStoreKv('hubs', __engineCtx.memoryHubs);
        await __engineCtx.auditAction(req, ds, targetId, 'ONBOARDING_UPDATED', await __engineCtx.resolveHubDisplayName(ds, targetId), { _targetId: targetId, questionsCount: Array.isArray(onboarding?.questions) ? onboarding.questions.length : 0, enabled: Boolean(onboarding?.enabled) });
        if (app.io) {
            app.io.emit('COMMUNITY_ONBOARDING_UPDATED', { hubId: targetId, onboarding });
            if (idx >= 0) app.io.emit('COMMUNITY_HUB_UPDATED', __engineCtx.memoryHubs[idx]);
        }
        return reply.send({ success: true, onboarding });
    };
const completeHubOnboardingHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetId = id || hubId || colonyId;
        const userId = req.principal?.id || req.body?.userId || 'guest';
        const userName = req.principal?.name || req.body?.userName || 'Member';
        const { answers, agreedRules } = req.body || {};

        await __engineCtx.kvSet(`colony_onboarded_${targetId}_${userId}`, { userId, userName, answers, agreedRules, completedAt: new Date().toISOString() });
        await __engineCtx.auditAction(req, ds, targetId, 'MEMBER_ONBOARDED', userName, { _targetId: userId, answers, agreedRules });
        if (app.io) {
            app.io.emit('COMMUNITY_MEMBER_ONBOARDED', { hubId: targetId, userId, userName, answers });
        }
        return reply.send({ success: true, message: 'Onboarding completed successfully' });
    };
const getHubSafetyHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const ctx = await loadColonySafetyContext(__engineCtx.buildModerationCtx(ds), { hubId: targetHubId });
        return reply.send(ctx.safety);
    };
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
    Object.assign(__engineCtx, { testEngagementSystemMessageHandler, getHubOnboardingHandler, updateHubOnboardingHandler, completeHubOnboardingHandler, getHubSafetyHandler, updateHubSafetyHandler, testAutoModHandler, getHubSafetyIncidentsHandler, getHubTagHandler, updateHubTagHandler, getHubAccessHandler });
}

module.exports = { registerChunk020 };
