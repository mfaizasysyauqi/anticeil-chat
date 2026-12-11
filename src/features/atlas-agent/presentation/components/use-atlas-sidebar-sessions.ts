import { useState } from 'react';
import { toast } from 'sonner';
import type { AiSession, AtlasProject } from '@/features/atlas-agent/domain/entities/index';
import { SESSION_PROJECTS_STORAGE_KEY } from '@/features/atlas-agent/presentation/components/atlas-agent-sidebar-constants';

export function useAtlasSidebarSessions({
  sessions,
  searchQuery,
  projects,
  t,
}: {
  sessions: AiSession[];
  searchQuery: string;
  projects: AtlasProject[];
  t: (key: string, params?: Record<string, any>) => string;
}) {
  const [sessionProjectMap, setSessionProjectMap] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(SESSION_PROJECTS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });

  const handleAssignSessionProject = (sessionId: string, projectId: string | null) => {
    setSessionProjectMap((prev) => {
      const next = { ...prev };
      if (projectId) {
        next[sessionId] = projectId;
      } else {
        delete next[sessionId];
      }
      try {
        localStorage.setItem(SESSION_PROJECTS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    if (projectId) {
      const proj = projects.find((p) => p.id === projectId);
      toast.success(t('Percakapan dimasukkan ke proyek "{{name}}"', { name: proj?.name || 'Proyek' }));
    } else {
      toast.info(t('Percakapan dikeluarkan dari proyek'));
    }
  };

  const filteredSessions = sessions.filter((s) => {
    const title = typeof s?.title === 'string' ? s.title : '';
    const query = searchQuery.toLowerCase();
    return (
      title.toLowerCase().includes(query) ||
      (Array.isArray(s?.messages) &&
        s.messages.some((m) => typeof m?.content === 'string' && m.content.toLowerCase().includes(query)))
    );
  });

  const pinnedSessions = filteredSessions.filter((s) => s.isPinned);
  const regularSessions = filteredSessions.filter((s) => !s.isPinned);

  return {
    sessionProjectMap,
    handleAssignSessionProject,
    pinnedSessions,
    regularSessions,
  };
}
