"use strict";


function registerChunk047(app, __engineCtx) {
const schedInterval = setInterval(async () => {
        try {
            const ds = await __engineCtx.getDb();
            if (!ds || !__engineCtx.dbReady) return;
            const nowIso = new Date().toISOString();
            const dueEvents = await ds.query(
                "SELECT * FROM anticeil_calendar_events WHERE status = 'scheduled' AND start_time <= $1 ORDER BY start_time ASC LIMIT 10",
                [nowIso]
            );
            if (!dueEvents || dueEvents.length === 0) return;

            for (const ev of dueEvents) {
                const channelId = ev.channel_id;
                if (!channelId) {
                    await ds.query("UPDATE anticeil_calendar_events SET status = 'cancelled' WHERE id = $1", [ev.id]);
                    continue;
                }
                const msgId = `msg-sched-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                const senderId = ev.user_id || 'system-scheduler';
                const senderName = 'Jadwal Pesan (Scheduler)';
                const senderEmail = 'scheduler@anticeil.com';
                const content = ev.description || ev.title;
                const now = new Date().toISOString();

                await ds.query(
                    `INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, updated_at)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
                    [msgId, channelId, senderId, senderName, senderEmail, null, 'bot', content, '[]', '{}', now, now]
                );

                await ds.query("UPDATE anticeil_calendar_events SET status = 'sent' WHERE id = $1", [ev.id]);

                const schedMsg = {
                    id: msgId,
                    channelId,
                    senderId,
                    senderName,
                    senderEmail,
                    senderAvatar: null,
                    senderRole: 'bot',
                    content,
                    createdAt: now,
                    attachments: [],
                    reactions: {},
                    replyTo: null,
                    isPinned: false,
                    pinnedAt: null,
                    pinnedBy: null
                };
                if (!__engineCtx.memoryMessages[channelId]) __engineCtx.memoryMessages[channelId] = [];
                __engineCtx.memoryMessages[channelId].push(schedMsg);

                if (app.io) {
                    app.io.emit('COMMUNITY_CHAT_MESSAGE', schedMsg);
                }
            }
        } catch (schedErr) {}
    }, 15000);
function getIOServer() {
        if (app && app.io) return app.io;
        return null;
    }
    Object.assign(__engineCtx, { schedInterval, getIOServer });
}

module.exports = { registerChunk047 };
