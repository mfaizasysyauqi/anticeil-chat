import type { Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import type { AtlasAgentContextValue } from '@/shared/ui/atlas/atlas-agent-context';
import type { AtlasProject } from '@/shared/contracts/atlas-agent/index';
import { AtlasAddonsDialogs } from '@/shared/ui/atlas/atlas-prompt-addons.tsx';

export function AtlasAgentOverlays({
  isCreateProjectOpen,
  setIsCreateProjectOpen,
  contextValue,
  projects,
  setLocalProjects,
  setActiveProjectId,
}: AtlasAgentOverlaysProps) {
  const { t } = useTranslation();

  const handleCreateProject = (name: string, description?: string) => {
    if (contextValue?.handleCreateProject) {
      contextValue.handleCreateProject(name, description);
    } else {
      const newProj: AtlasProject = { id: `proj_${Date.now()}`, name, description };
      const updated = [newProj, ...projects];
      setLocalProjects(updated);
      setActiveProjectId(newProj.id);
      try {
        localStorage.setItem('anticeil_atlas_projects', JSON.stringify(updated));
      } catch {}
    }
    toast.success(t('Proyek "{{name}}" dibuat', { name }));
  };

  return (
    <AtlasAddonsDialogs
      isCreateProjectOpen={isCreateProjectOpen}
      onCloseCreateProject={() => setIsCreateProjectOpen(false)}
      onCreateProject={handleCreateProject}
    />
  );
}

export interface AtlasAgentOverlaysProps {
  isCreateProjectOpen: boolean;
  setIsCreateProjectOpen: (open: boolean) => void;
  contextValue: AtlasAgentContextValue | null;
  projects: AtlasProject[];
  setLocalProjects: Dispatch<SetStateAction<AtlasProject[]>>;
  setActiveProjectId: (id: string | null) => void;
}
