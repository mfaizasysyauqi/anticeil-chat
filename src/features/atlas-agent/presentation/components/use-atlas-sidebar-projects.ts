import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { AtlasProject } from '@/features/atlas-agent/domain/entities/index';
import {
  MAX_PINNED_PROJECTS,
  MAX_SIDEBAR_PROJECTS,
  PINNED_PROJECTS_STORAGE_KEY,
  getProjectTimestamp,
} from '@/features/atlas-agent/presentation/components/atlas-agent-sidebar-constants';

export function useAtlasSidebarProjects({
  projects,
  searchQuery,
  t,
}: {
  projects: AtlasProject[];
  searchQuery: string;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  const [isAllProjectsOpen, setIsAllProjectsOpen] = useState(false);
  const [modalProjectSearch, setModalProjectSearch] = useState('');
  const [pinnedProjectIds, setPinnedProjectIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(PINNED_PROJECTS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, MAX_PINNED_PROJECTS) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const validIds = new Set(projects.map((p) => p.id));
    setPinnedProjectIds((prev) => {
      const filtered = prev.filter((id) => validIds.has(id)).slice(0, MAX_PINNED_PROJECTS);
      if (filtered.length !== prev.length) {
        try {
          localStorage.setItem(PINNED_PROJECTS_STORAGE_KEY, JSON.stringify(filtered));
        } catch {}
        return filtered;
      }
      return prev;
    });
  }, [projects]);

  const handleTogglePinProject = (projectId: string) => {
    setPinnedProjectIds((prev) => {
      const isAlreadyPinned = prev.includes(projectId);
      if (!isAlreadyPinned && prev.length >= MAX_PINNED_PROJECTS) {
        toast.error(t('Maksimal 3 proyek yang dapat disematkan'));
        return prev;
      }
      const next = isAlreadyPinned
        ? prev.filter((id) => id !== projectId)
        : [...prev, projectId];
      try {
        localStorage.setItem(PINNED_PROJECTS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const orderedProjects = useMemo(() => {
    const withTs = projects.map((proj, idx) => ({
      proj,
      ts: getProjectTimestamp(proj, idx),
    }));
    const pinnedSet = new Set(pinnedProjectIds);
    const pinned = pinnedProjectIds
      .map((id) => projects.find((p) => p.id === id))
      .filter((p): p is AtlasProject => Boolean(p));
    const unpinned = withTs
      .filter(({ proj }) => !pinnedSet.has(proj.id))
      .sort((a, b) => b.ts - a.ts)
      .map(({ proj }) => proj);
    return [...pinned, ...unpinned];
  }, [projects, pinnedProjectIds]);

  const filteredProjects = useMemo(() => {
    const query = searchQuery.toLowerCase();
    if (!query) return orderedProjects;
    return orderedProjects.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        (p.description && p.description.toLowerCase().includes(query)),
    );
  }, [orderedProjects, searchQuery]);

  const visibleSidebarProjects = useMemo(
    () => filteredProjects.slice(0, MAX_SIDEBAR_PROJECTS),
    [filteredProjects],
  );

  const modalFilteredProjects = useMemo(() => {
    const q = modalProjectSearch.trim().toLowerCase();
    if (!q) return orderedProjects;
    return orderedProjects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q)),
    );
  }, [orderedProjects, modalProjectSearch]);

  return {
    pinnedProjectIds,
    isAllProjectsOpen,
    setIsAllProjectsOpen,
    modalProjectSearch,
    setModalProjectSearch,
    orderedProjects,
    filteredProjects,
    visibleSidebarProjects,
    modalFilteredProjects,
    handleTogglePinProject,
  };
}
