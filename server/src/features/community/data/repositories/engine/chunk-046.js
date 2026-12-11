"use strict";
const { isOfficialPlatformAdmin } = require("../../../../../core/infrastructure/db");
const { runEnterpriseDomainCapture } = require("../../../../auth/data/repositories/auth.service");

function registerChunk046(app, __engineCtx) {
const updateActivityCatalogHandler = async (req, reply) => {
        const callerId = __engineCtx.requireAuth(req, reply);
        if (!callerId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const list = await __engineCtx.kvGet('community_activities_catalog', []);
        const arr = Array.isArray(list) ? list : [];
        const index = arr.findIndex(a => a.id === id);
        const existing = index !== -1 ? arr[index] : null;
        const isOfficialAdmin = await isOfficialPlatformAdmin(callerId);
        const isCreator = existing && existing.creatorId && String(existing.creatorId) === callerId;
        if (!isOfficialAdmin && !isCreator) {
            return reply.status(403).send({ error: 'Akses ditolak: Hanya pemilik aplikasi atau akun resmi yang diizinkan mengedit metadata aplikasi.' });
        }
        const { userEmail: _ue, creatorId: _cid, creatorEmail: _cem, developer: _dev, serverCount: _sc, colonyCount: _cc, ...cleanBody } = body;
        const count = await __engineCtx.countAppColoniesFromKv(id);
        if (index === -1) {
            const newApp = { ...cleanBody, id, creatorId: callerId, developer: (existing && existing.developer) || 'Pengembang Anticeil' };
            await __engineCtx.kvSet('community_activities_catalog', [newApp, ...arr]);
            return reply.send({ ...newApp, colonyCount: count, serverCount: `${count} Colony` });
        }
        const updatedApp = { ...arr[index], ...cleanBody, id };
        arr[index] = updatedApp;
        await __engineCtx.kvSet('community_activities_catalog', arr);
        return reply.send({ ...updatedApp, colonyCount: count, serverCount: `${count} Colony` });
    };
const deleteActivityCatalogHandler = async (req, reply) => {
        const callerId = __engineCtx.requireAuth(req, reply);
        if (!callerId) return;
        const { id } = req.params || {};
        const list = await __engineCtx.kvGet('community_activities_catalog', []);
        const arr = Array.isArray(list) ? list : [];
        const existing = arr.find(a => a.id === id);
        const isOfficialAdmin = await isOfficialPlatformAdmin(callerId);
        const isCreator = existing && existing.creatorId && String(existing.creatorId) === callerId;
        if (!isOfficialAdmin && !isCreator) {
            return reply.status(403).send({ error: 'FORBIDDEN', message: 'Akses ditolak.' });
        }
        await __engineCtx.kvSet('community_activities_catalog', arr.filter(a => a.id !== id));
        return reply.send({ success: true, id });
    };
const ssoAutoJoinHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const ds = await __engineCtx.getDb();
        const profile = await __engineCtx.getDbUserProfile(ds, userId).catch(() => null);
        const verifiedEmail = String(profile?.email || req.principal?.email || '').trim();
        if (!verifiedEmail || !verifiedEmail.includes('@')) {
            return reply.send({ success: false, joinedColonies: [] });
        }
        const joinedColonies = await runEnterpriseDomainCapture(userId, verifiedEmail);
        return reply.send({ success: true, joinedColonies });
    };
const getAiSessionsHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const sessions = await __engineCtx.kvGet(`ai_sessions_${userId}`, []);
        return reply.send(sessions);
    };
const createAiSessionHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const body = req.body || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await __engineCtx.kvGet(key, []);
        const updated = [body, ...sessions.filter(s => s.id !== body.id)];
        await __engineCtx.kvSet(key, updated);
        return reply.send(body);
    };
const updateAiSessionHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await __engineCtx.kvGet(key, []);
        const updated = sessions.map(s => s.id === id ? { ...s, ...body } : s);
        await __engineCtx.kvSet(key, updated);
        return reply.send({ success: true, id });
    };
const updateAiSessionMessagesHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await __engineCtx.kvGet(key, []);
        const nextTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : null;
        const updated = sessions.map(s => s.id === id ? { ...s, messages: body.messages || [], ...(nextTitle ? { title: nextTitle } : {}) } : s);
        await __engineCtx.kvSet(key, updated);
        return reply.send({ success: true, id });
    };
const pinAiSessionHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await __engineCtx.kvGet(key, []);
        const updated = sessions.map(s => s.id === id ? { ...s, isPinned: body.isPinned } : s);
        await __engineCtx.kvSet(key, updated);
        return reply.send({ success: true, id });
    };
const deleteAiSessionHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await __engineCtx.kvGet(key, []);
        await __engineCtx.kvSet(key, sessions.filter(s => s.id !== id));
        return reply.send({ success: true, id });
    };
const deleteAiSessionMessagesHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await __engineCtx.kvGet(key, []);
        const updated = sessions.map(s => s.id === id ? { ...s, messages: [] } : s);
        await __engineCtx.kvSet(key, updated);
        return reply.send({ success: true, id });
    };
const INITIAL_QUESTS = [];
const getQuestsHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req) || 'guest';
        const deletedIds = await __engineCtx.kvGet('community_quests_deleted_ids', []);
        const rawList = await __engineCtx.kvGet('community_quests_list', []);
        const questList = rawList.filter((q) => !deletedIds.includes(q.id));
        if (questList.length !== rawList.length) {
            await __engineCtx.kvSet('community_quests_list', questList);
        }
        const userQuestsState = await __engineCtx.kvGet(`community_quests_user_${userId}`, {});

        const quests = questList.map((q) => {
            const state = userQuestsState[q.id] || {};
            const status = state.status || 'available';
            const progress = state.progress || 0;
            return {
                ...q,
                status,
                progress,
                acceptedAt: state.acceptedAt || null,
                claimedAt: state.claimedAt || null,
            };
        });
        return reply.send(quests);
    };
const createQuestHandler = async (req, reply) => {
        const adminId = await __engineCtx.requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const body = req.body || {};
        const newQuest = {
            id: body.id || `quest_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            title: body.title || 'Misi Komunitas Baru',
            subtitle: body.subtitle || 'Selesaikan misi untuk mendapatkan Dew gratis.',
            category: body.category || 'activity',
            promoter: body.promoter || 'Anticeil Community',
            coverUrl: body.coverUrl || 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=800&auto=format&fit=crop&q=80',
            badge: body.badge || 'Misi Baru',
            rewardDew: Number(body.rewardDew) || 50,
            rewardIcon: '💧',
            target: Number(body.target) || 1,
            unit: body.unit || 'kali',
            actionLabel: body.actionLabel || 'Luncurkan',
            appId: body.appId || 'chat',
            endsAt: body.endsAt || '2026-12-31T23:59:59Z',
            status: 'available',
            progress: 0,
            createdAt: new Date().toISOString(),
        };

        const deletedIds = await __engineCtx.kvGet('community_quests_deleted_ids', []);
        if (deletedIds.includes(newQuest.id)) {
            await __engineCtx.kvSet('community_quests_deleted_ids', deletedIds.filter((d) => d !== newQuest.id));
        }

        const currentList = await __engineCtx.kvGet('community_quests_list', INITIAL_QUESTS);
        const updated = [newQuest, ...currentList.filter((q) => q.id !== newQuest.id && !deletedIds.includes(q.id))];
        await __engineCtx.kvSet('community_quests_list', updated);

        return reply.send({
            success: true,
            message: `Quest "${newQuest.title}" berhasil ditambahkan! 🎯`,
            quest: newQuest,
            quests: updated,
        });
    };
const updateQuestHandler = async (req, reply) => {
        const adminId = await __engineCtx.requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const currentList = await __engineCtx.kvGet('community_quests_list', INITIAL_QUESTS);
        const index = currentList.findIndex((q) => q.id === id);

        if (index === -1) {
            return reply.send({ success: false, message: 'Quest tidak ditemukan.' });
        }

        const updatedQuest = {
            ...currentList[index],
            ...body,
            id,
            rewardDew: body.rewardDew !== undefined ? Number(body.rewardDew) : currentList[index].rewardDew,
            target: body.target !== undefined ? Number(body.target) : currentList[index].target,
        };
        currentList[index] = updatedQuest;
        await __engineCtx.kvSet('community_quests_list', currentList);

        return reply.send({
            success: true,
            message: `Quest "${updatedQuest.title}" berhasil diperbarui! ✨`,
            quest: updatedQuest,
        });
    };
const deleteQuestHandler = async (req, reply) => {
        const adminId = await __engineCtx.requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const { id } = req.params || {};
        const deletedIds = await __engineCtx.kvGet('community_quests_deleted_ids', []);
        if (!deletedIds.includes(id)) {
            deletedIds.push(id);
            await __engineCtx.kvSet('community_quests_deleted_ids', deletedIds);
        }

        const currentList = await __engineCtx.kvGet('community_quests_list', INITIAL_QUESTS);
        const updated = currentList.filter((q) => q.id !== id && !deletedIds.includes(q.id));
        await __engineCtx.kvSet('community_quests_list', updated);

        return reply.send({
            success: true,
            message: 'Quest berhasil dihapus dari daftar!',
            deletedId: id,
            quests: updated,
        });
    };
const acceptQuestHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { questId } = req.body || {};

        const questList = await __engineCtx.kvGet('community_quests_list', INITIAL_QUESTS);
        const target = questList.find((q) => q.id === questId);
        if (!target) {
            return reply.send({ success: false, message: 'Quest tidak ditemukan.' });
        }

        const stateKey = `community_quests_user_${userId}`;
        const userQuestsState = await __engineCtx.kvGet(stateKey, {});
        const existing = userQuestsState[questId] || {};

        if (existing.status === 'claimed') {
            return reply.send({ success: false, message: 'Quest ini sudah Anda klaim sebelumnya.' });
        }

        userQuestsState[questId] = {
            ...existing,
            status: existing.status === 'completed' ? 'completed' : 'in_progress',
            progress: existing.progress || 0,
            acceptedAt: existing.acceptedAt || new Date().toISOString(),
        };

        await __engineCtx.kvSet(stateKey, userQuestsState);
        return reply.send({
            success: true,
            message: `Quest "${target.title}" berhasil diterima! Selesaikan untuk mendapatkan ${target.rewardDew} Dew. 🎯`,
            quest: { ...target, ...userQuestsState[questId] },
        });
    };
    Object.assign(__engineCtx, { updateActivityCatalogHandler, deleteActivityCatalogHandler, ssoAutoJoinHandler, getAiSessionsHandler, createAiSessionHandler, updateAiSessionHandler, updateAiSessionMessagesHandler, pinAiSessionHandler, deleteAiSessionHandler, deleteAiSessionMessagesHandler, INITIAL_QUESTS, getQuestsHandler, createQuestHandler, updateQuestHandler, deleteQuestHandler, acceptQuestHandler });
}

module.exports = { registerChunk046 };
