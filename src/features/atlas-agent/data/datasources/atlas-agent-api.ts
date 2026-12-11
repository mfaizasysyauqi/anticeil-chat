import { api } from '@/core/network/api';
import type { AiSession, AiMessage } from '@/features/atlas-agent/domain/entities/index';
import {
  getStoredSessions,
  saveStoredSessions,
  getActiveSessionId,
  setActiveSessionId,
} from '@/features/atlas-agent/services/ai-storage';

async function pushLocalSessionsToServer(local: AiSession[]): Promise<void> {
  await Promise.all(
    local.map((session) =>
      api.post<AiSession>('/v1/atlas-agent/sessions', session).catch(() => null),
    ),
  );
}

export const atlasAgentApi = {
  async getSessions(): Promise<AiSession[]> {
    try {
      const res = await api.get<AiSession[]>('/v1/atlas-agent/sessions');
      if (Array.isArray(res)) {
        if (res.length === 0) {
          const local = getStoredSessions();
          if (local.length > 0) {
            await pushLocalSessionsToServer(local);
            return local;
          }
        }
        saveStoredSessions(res);
        return res;
      }
    } catch {}
    return getStoredSessions();
  },

  async createSession(title?: string): Promise<AiSession> {
    const safeTitle =
      typeof title === 'string' && title.trim() ? title.trim() : 'Percakapan Baru';
    const draft: AiSession = {
      id: `atlas_sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: safeTitle,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
    };
    const res = await api.post<AiSession>('/v1/atlas-agent/sessions', draft);
    if (!res || !res.id) {
      throw new Error('Failed to create Atlas session');
    }
    const stored = getStoredSessions();
    saveStoredSessions([res, ...stored.filter((s) => s.id !== res.id)]);
    setActiveSessionId(res.id);
    return res;
  },

  async updateSessionTitle(sessionId: string, newTitle: string): Promise<AiSession | null> {
    const cleanTitle = newTitle.trim();
    if (!cleanTitle) return null;

    await api.patch(`/v1/atlas-agent/sessions/${sessionId}`, { title: cleanTitle });

    const stored = getStoredSessions();
    let updatedSession: AiSession | null = null;
    const updatedList = stored.map((s) => {
      if (s.id === sessionId) {
        updatedSession = { ...s, title: cleanTitle, updatedAt: new Date().toISOString() };
        return updatedSession;
      }
      return s;
    });
    saveStoredSessions(updatedList);
    return updatedSession;
  },

  async updateSessionMessages(sessionId: string, messages: AiMessage[]): Promise<void> {
    let newTitle: string | undefined;
    const stored = getStoredSessions();
    const existing = stored.find((s) => s.id === sessionId);

    if (existing && (existing.title === 'Percakapan Baru' || !existing.title) && messages.length > 0) {
      const firstUserMsg = messages.find((m) => m.role === 'user');
      if (firstUserMsg) {
        newTitle = firstUserMsg.content.slice(0, 36) + (firstUserMsg.content.length > 36 ? '...' : '');
      }
    }

    await api.put(`/v1/atlas-agent/sessions/${sessionId}/messages`, {
      messages,
      title: newTitle,
    });

    const updated = stored.map((s) => {
      if (s.id === sessionId) {
        return {
          ...s,
          messages,
          title: newTitle || s.title,
          updatedAt: new Date().toISOString(),
        };
      }
      return s;
    });
    saveStoredSessions(updated);
  },

  async clearSessionMessages(sessionId: string): Promise<void> {
    await api.delete(`/v1/atlas-agent/sessions/${sessionId}/messages`);

    const stored = getStoredSessions();
    const updated = stored.map((s) => {
      if (s.id === sessionId) {
        return { ...s, messages: [], updatedAt: new Date().toISOString() };
      }
      return s;
    });
    saveStoredSessions(updated);
  },

  async deleteSession(sessionId: string): Promise<void> {
    await api.delete(`/v1/atlas-agent/sessions/${sessionId}`);

    const stored = getStoredSessions();
    const updated = stored.filter((s) => s.id !== sessionId);
    saveStoredSessions(updated);

    const activeId = getActiveSessionId();
    if (activeId === sessionId) {
      const nextActive = updated[0]?.id || null;
      setActiveSessionId(nextActive);
    }
  },

  async togglePinSession(sessionId: string): Promise<boolean> {
    const stored = getStoredSessions();
    const target = stored.find((s) => s.id === sessionId);
    const nextPinned = !target?.isPinned;

    await api.patch(`/v1/atlas-agent/sessions/${sessionId}/pin`, { isPinned: nextPinned });

    saveStoredSessions(
      stored.map((s) => (s.id === sessionId ? { ...s, isPinned: nextPinned } : s)),
    );
    return nextPinned;
  },
};

export const aiCommandCenterApi = atlasAgentApi;
