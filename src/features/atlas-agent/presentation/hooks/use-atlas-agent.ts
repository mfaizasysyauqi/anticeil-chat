import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { translate as t } from '@/core/i18n/index';
import type { AiSession, AiMessage, AtlasProject } from '@/features/atlas-agent/domain/entities/index';
import {
  getStoredSessions,
  getActiveSessionId,
  setActiveSessionId as storeActiveSessionId,
} from '@/features/atlas-agent/services/ai-storage';
import { atlasAgentApi } from '@/features/atlas-agent/data/datasources/atlas-agent-api';

export function useAtlasAgent() {
  const [sessions, setSessions] = useState<AiSession[]>(() => {
    // Read cleanly from local storage without any dummy session injection
    return getStoredSessions();
  });

  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    const storedId = getActiveSessionId();
    const storedList = getStoredSessions();
    if (storedId && storedList.some((s) => s.id === storedId)) return storedId;
    return storedList[0]?.id || null;
  });

  const [isGroqSettingsOpen, setIsGroqSettingsOpen] = useState(false);
  const [manageModalSection, setManageModalSection] = useState<'connectors' | 'ai-credits' | 'dew' | null>(null);

  const [projects, setProjects] = useState<AtlasProject[]>(() => {
    try {
      const raw = localStorage.getItem('anticeil_atlas_projects');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

  const handleCreateProject = useCallback((name: string, description?: string): AtlasProject => {
    const newProj: AtlasProject = { id: `proj_${Date.now()}`, name, description };
    setProjects((prev) => {
      const updated = [newProj, ...prev];
      try {
        localStorage.setItem('anticeil_atlas_projects', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    setActiveProjectId(newProj.id);
    return newProj;
  }, []);

  const handleDeleteProject = useCallback((projectId: string) => {
    setProjects((prev) => {
      const updated = prev.filter((p) => p.id !== projectId);
      try {
        localStorage.setItem('anticeil_atlas_projects', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    setActiveProjectId((prevId) => (prevId === projectId ? null : prevId));
  }, []);

  const handleRenameProject = useCallback((projectId: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setProjects((prev) => {
      const updated = prev.map((p) => (p.id === projectId ? { ...p, name: trimmed } : p));
      try {
        localStorage.setItem('anticeil_atlas_projects', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  // Load sessions from API / persistent backend on mount
  useEffect(() => {
    let isMounted = true;
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('token') || localStorage.getItem('ap_token')
        : null;

    if (!token) {
      setSessions([]);
      setActiveSessionId(null);
      return;
    }

    atlasAgentApi.getSessions().then((fetched) => {
      if (!isMounted) return;
      if (Array.isArray(fetched)) {
        setSessions(fetched);
        if (fetched.length > 0) {
          const currentActive = getActiveSessionId();
          if (!currentActive || !fetched.some((s) => s.id === currentActive)) {
            setActiveSessionId(fetched[0].id);
            storeActiveSessionId(fetched[0].id);
          }
        } else {
          setActiveSessionId(null);
        }
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Listen to logout & storage clearing events
  useEffect(() => {
    const handleClearState = () => {
      setSessions([]);
      setActiveSessionId(null);
    };

    window.addEventListener('anticeil_logout', handleClearState);
    return () => {
      window.removeEventListener('anticeil_logout', handleClearState);
    };
  }, []);

  // Sync activeSessionId with storage
  const handleSelectSession = useCallback((id: string | null) => {
    setActiveSessionId(id);
    if (id) {
      storeActiveSessionId(id);
    } else {
      localStorage.removeItem('anticeil_active_ai_session_id');
    }
  }, []);

  // Fullstack Create Session
  const handleCreateNewSession = useCallback(
    async (title?: string): Promise<AiSession | null> => {
      if (!title) {
        const current = sessions.find((s) => s.id === activeSessionId) || sessions[0];
        if (!current) {
          return null;
        }
        if ((current.messages?.length ?? 0) === 0) {
          return current;
        }
      }
      const safeTitle = typeof title === 'string' && title.trim() ? title.trim() : 'Percakapan Baru';
      try {
        const newSession = await atlasAgentApi.createSession(safeTitle);
        setSessions((prev) => [newSession, ...prev.filter((s) => s.id !== newSession.id)]);
        setActiveSessionId(newSession.id);
        storeActiveSessionId(newSession.id);
        return newSession;
      } catch {
        toast.error(t('Gagal membuat sesi Atlas'));
        return null;
      }
    },
    [sessions, activeSessionId],
  );

  // Fullstack Update Session Title (Rename)
  const handleRenameSession = useCallback(async (sessionId: string, newTitle: string) => {
    try {
      const updated = await atlasAgentApi.updateSessionTitle(sessionId, newTitle);
      if (updated) {
        setSessions((prev) =>
          prev.map((s) => (s.id === sessionId ? { ...s, title: updated.title } : s)),
        );
      }
    } catch {
      toast.error(t('Gagal mengganti nama sesi Atlas'));
    }
  }, []);

  // Fullstack Update Messages
  const handleUpdateSessionMessages = useCallback(
    async (sessionId: string, messages: AiMessage[]) => {
      try {
        await atlasAgentApi.updateSessionMessages(sessionId, messages);
      } catch {
        toast.error(t('Gagal menyimpan sesi Atlas ke server'));
      }

      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== sessionId) return s;
          let newTitle = s.title;
          if ((s.title === 'Percakapan Baru' || !s.title) && messages.length > 0) {
            const firstUserMsg = messages.find((m) => m.role === 'user');
            if (firstUserMsg) {
              newTitle =
                firstUserMsg.content.slice(0, 36) +
                (firstUserMsg.content.length > 36 ? '...' : '');
            }
          }
          return {
            ...s,
            title: newTitle,
            messages,
            updatedAt: new Date().toISOString(),
          };
        }),
      );
    },
    [],
  );

  // Fullstack Clear Session Messages
  const handleClearSessionMessages = useCallback(async (sessionId: string) => {
    try {
      await atlasAgentApi.clearSessionMessages(sessionId);
    } catch {
      toast.error(t('Gagal menghapus pesan sesi Atlas'));
      return;
    }
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, messages: [] } : s)),
    );
  }, []);

  // Fullstack Delete Session
  const handleDeleteSession = useCallback(
    async (sessionId: string) => {
      try {
        await atlasAgentApi.deleteSession(sessionId);
      } catch {
        toast.error(t('Gagal menghapus sesi Atlas'));
        return;
      }
      setSessions((prev) => {
        const remaining = prev.filter((s) => s.id !== sessionId);
        if (activeSessionId === sessionId) {
          const nextId = remaining[0]?.id || null;
          setActiveSessionId(nextId);
          if (nextId) {
            storeActiveSessionId(nextId);
          } else {
            localStorage.removeItem('anticeil_active_ai_session_id');
          }
        }
        return remaining;
      });
    },
    [activeSessionId],
  );

  // Fullstack Toggle Pin
  const handleTogglePinSession = useCallback(async (sessionId: string) => {
    try {
      const isPinned = await atlasAgentApi.togglePinSession(sessionId);
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, isPinned } : s)),
      );
    } catch {
      toast.error(t('Gagal menyematkan sesi Atlas'));
    }
  }, []);

  return {
    sessions,
    activeSessionId,
    setActiveSessionId: handleSelectSession,
    handleCreateNewSession,
    handleRenameSession,
    handleUpdateSessionMessages,
    handleClearSessionMessages,
    handleDeleteSession,
    handleTogglePinSession,
    isGroqSettingsOpen,
    setIsGroqSettingsOpen,
    manageModalSection,
    setManageModalSection,
    projects,
    setProjects,
    activeProjectId,
    setActiveProjectId,
    handleCreateProject,
    handleDeleteProject,
    handleRenameProject,
  };
}

// Backward compatibility alias
export const useAiCommandCenter = useAtlasAgent;
