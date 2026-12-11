import { kvGet, kvSet } from '../../../../core/infrastructure/db';

export async function listThreadsKv(channelId: string, search?: string): Promise<any[]> {
  const list = await kvGet<any[]>(`colony_threads_${channelId}`, []);
  const items = Array.isArray(list) ? list : [];
  if (!search) return items;
  const q = String(search).toLowerCase();
  return items.filter((t) => String(t?.name || t?.title || '').toLowerCase().includes(q));
}

export async function createThreadKv(
  channelId: string,
  thread: any,
  initialMessage?: string
): Promise<void> {
  const key = `colony_threads_${channelId}`;
  const list = await kvGet<any[]>(key, []);
  await kvSet(key, [thread, ...(Array.isArray(list) ? list.filter((t) => t?.id !== thread.id) : [])]);
  if (initialMessage) {
    await appendThreadMessageKv(thread.id, {
      id: `msg_${Date.now()}_init`,
      channelId: thread.id,
      senderId: thread.creatorId || 'user',
      senderName: thread.creatorName || 'Anggota',
      senderAvatar: thread.creatorAvatar || null,
      content: initialMessage,
      createdAt: thread.createdAt || new Date().toISOString(),
    });
  }
}

export async function listThreadMessagesKv(threadId: string): Promise<any[]> {
  const list = await kvGet<any[]>(`colony_thread_msgs_${threadId}`, []);
  return Array.isArray(list) ? list : [];
}

export async function appendThreadMessageKv(threadId: string, msg: any, channelId?: string): Promise<void> {
  const mKey = `colony_thread_msgs_${threadId}`;
  const list = await kvGet<any[]>(mKey, []);
  await kvSet(mKey, [...(Array.isArray(list) ? list : []), msg]);
  if (channelId) {
    const tKey = `colony_threads_${channelId}`;
    const threads = await kvGet<any[]>(tKey, []);
    if (Array.isArray(threads)) {
      await kvSet(
        tKey,
        threads.map((t) =>
          t?.id === threadId
            ? { ...t, messageCount: Number(t.messageCount || 0) + 1, lastMessageAt: msg.createdAt }
            : t
        )
      );
    }
  }
}
