import type { ColonyMessage, ColonyThread } from '@/features/chat/domain/entities/chat-types';

export function filterThreadsByName(threads: ColonyThread[], search?: string): ColonyThread[] {
  if (!search) return threads;
  const query = search.toLowerCase();
  return threads.filter((t) => t.name.toLowerCase().includes(query));
}

export function upsertThread(threads: ColonyThread[], thread: ColonyThread): ColonyThread[] {
  return [thread, ...threads.filter((t) => t.id !== thread.id)];
}

export function patchThread(
  threads: ColonyThread[],
  threadId: string,
  patch: { name?: string },
): ColonyThread[] {
  return threads.map((t) => (t.id === threadId ? { ...t, ...patch } : t));
}

export function removeThread(threads: ColonyThread[], threadId: string): ColonyThread[] {
  return threads.filter((t) => t.id !== threadId);
}

export function upsertThreadMessage(
  messages: ColonyMessage[],
  message: ColonyMessage,
): ColonyMessage[] {
  return [...messages.filter((m) => m.id !== message.id), message];
}
