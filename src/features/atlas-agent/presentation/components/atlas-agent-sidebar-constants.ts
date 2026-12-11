import type { AtlasProject } from '@/features/atlas-agent/domain/entities/index';

export const PINNED_PROJECTS_STORAGE_KEY = 'anticeil_atlas_pinned_projects';
export const SESSION_PROJECTS_STORAGE_KEY = 'anticeil_atlas_session_projects';
export const MAX_PINNED_PROJECTS = 3;
export const MAX_SIDEBAR_PROJECTS = 5;

export function getProjectTimestamp(project: AtlasProject, fallbackIndex: number): number {
  const anyProj = project as any;
  if (anyProj.updatedAt) {
    const t = new Date(anyProj.updatedAt).getTime();
    if (!Number.isNaN(t)) return t;
  }
  if (anyProj.createdAt) {
    const t = new Date(anyProj.createdAt).getTime();
    if (!Number.isNaN(t)) return t;
  }
  const match = /^proj_(\d+)/.exec(project.id);
  if (match) {
    const parsed = Number(match[1]);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return -fallbackIndex;
}
