"use strict";
const { creditSeasonalDew } = require("../../../../billing/data/repositories/order.service");

function registerChunk047(app, __engineCtx) {
const progressQuestHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { questId, amount = 1 } = req.body || {};
        const stepAmount = Math.max(1, Math.min(5, Math.round(Number(amount) || 1)));

        const questList = await __engineCtx.kvGet('community_quests_list', __engineCtx.INITIAL_QUESTS);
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
            const questList = await __engineCtx.kvGet('community_quests_list', __engineCtx.INITIAL_QUESTS);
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
    Object.assign(__engineCtx, { progressQuestHandler, claimQuestHandler, getClaimedQuestsHandler, routePrefixes });
}

module.exports = { registerChunk047 };
