"use strict";
const { creditSeasonalDew } = require("../../billing/order.service");

function registerChunk029(app, __engineCtx) {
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
const progressQuestHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { questId, amount = 1 } = req.body || {};
        const stepAmount = Math.max(1, Math.min(5, Math.round(Number(amount) || 1)));

        const questList = await __engineCtx.kvGet('community_quests_list', INITIAL_QUESTS);
        const target = questList.find((q) => q.id === questId);
        if (!target) {
            return reply.send({ success: false, message: 'Quest tidak ditemukan.' });
        }

        const stateKey = `community_quests_user_${userId}`;
        const userQuestsState = await __engineCtx.kvGet(stateKey, {});
        const existing = userQuestsState[questId];
        if (!existing || existing.status === 'available') {
            return reply.status(400).send({ success: false, message: 'Terima misi terlebih dahulu sebelum mencatat progres.' });
        }

        if (existing.status === 'claimed') {
            return reply.send({ success: false, message: 'Quest ini sudah diklaim.' });
        }

        const newProgress = Math.min(target.target, (existing.progress || 0) + stepAmount);
        const newStatus = newProgress >= target.target ? 'completed' : 'in_progress';

        userQuestsState[questId] = {
            ...existing,
            status: newStatus,
            progress: newProgress,
            completedAt: newStatus === 'completed' ? (existing.completedAt || new Date().toISOString()) : null,
        };

        await __engineCtx.kvSet(stateKey, userQuestsState);
        return reply.send({
            success: true,
            message: newStatus === 'completed' ? `Selamat! Quest "${target.title}" telah selesai! Klaim Dew sekarang. 🎉` : `Progress quest "${target.title}" diperbarui.`,
            quest: { ...target, ...userQuestsState[questId] },
        });
    };
const claimQuestHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { questId } = req.body || {};

        return __engineCtx.withUserEconomyLock(userId, async () => {
            const questList = await __engineCtx.kvGet('community_quests_list', INITIAL_QUESTS);
            const target = questList.find((q) => q.id === questId);
            if (!target) {
                return reply.status(404).send({ success: false, message: 'Quest tidak ditemukan.' });
            }

            const stateKey = `community_quests_user_${userId}`;
            const userQuestsState = await __engineCtx.kvGet(stateKey, {});
            const existing = userQuestsState[questId] || {};

            if (existing.status === 'claimed') {
                return reply.status(409).send({ success: false, message: 'Hadiah quest ini sudah pernah diklaim.' });
            }
            if (existing.status !== 'completed') {
                return reply.status(400).send({ success: false, message: 'Selesaikan quest hingga 100% sebelum mengklaim Dew.' });
            }

            // Set claimed
            userQuestsState[questId] = {
                ...existing,
                status: 'claimed',
                progress: target.target,
                claimedAt: new Date().toISOString(),
            };
            await __engineCtx.kvSet(stateKey, userQuestsState);

            // Increase Seasonal Dew Balance (Toko Dew personal only, resets quarterly)
            const newBalance = await creditSeasonalDew(userId, target.rewardDew);

            // Save into claimed history
            const claimedKey = `community_quests_claimed_${userId}`;
            const claimedHistory = await __engineCtx.kvGet(claimedKey, []);
            const claimedRecord = {
                ...target,
                claimedAt: new Date().toISOString(),
            };
            await __engineCtx.kvSet(claimedKey, [claimedRecord, ...claimedHistory.filter((c) => c.id !== questId)]);

            return reply.send({
                success: true,
                message: `Selamat! Anda berhasil mengklaim +${target.rewardDew} Dew Musiman (${newBalance.seasonLabel}) dari quest "${target.title}"! 💧🎉`,
                rewardDew: target.rewardDew,
                newBalance,
                quest: { ...target, ...userQuestsState[questId] },
            });
        });
    };
const getClaimedQuestsHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const list = await __engineCtx.kvGet(`community_quests_claimed_${userId}`, []);
        return reply.send(list);
    };
const routePrefixes = ['/v1/community', '/v1/messages', '/v1/colony', '/api/v1/community', '/api/v1/messages', '/api/v1/colony'];
    Object.assign(__engineCtx, { deleteAiSessionMessagesHandler, getQuestsHandler, createQuestHandler, updateQuestHandler, deleteQuestHandler, acceptQuestHandler, progressQuestHandler, claimQuestHandler, getClaimedQuestsHandler, routePrefixes });
}

module.exports = { registerChunk029 };
