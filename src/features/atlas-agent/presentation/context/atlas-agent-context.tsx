import React, { createContext, useContext } from 'react';
import { useAtlasAgent } from '@/features/atlas-agent/presentation/hooks/use-atlas-agent';
import type { AiSession, AiMessage, AtlasProject } from '@/features/atlas-agent/domain/entities/index';

export interface AtlasAgentContextValue {
  sessions: AiSession[];
  activeSessionId: string | null;
  setActiveSessionId: (id: string | null) => void;
  handleCreateNewSession: (title?: string) => Promise<AiSession | null>;
  handleRenameSession: (sessionId: string, newTitle: string) => Promise<void>;
  handleUpdateSessionMessages: (sessionId: string, messages: AiMessage[]) => Promise<void>;
  handleClearSessionMessages: (sessionId: string) => Promise<void>;
  handleDeleteSession: (sessionId: string) => Promise<void>;
  handleTogglePinSession: (sessionId: string) => Promise<void>;
  isGroqSettingsOpen: boolean;
  setIsGroqSettingsOpen: (open: boolean) => void;
  manageModalSection: 'connectors' | 'ai-credits' | 'dew' | null;
  setManageModalSection: (section: 'connectors' | 'ai-credits' | 'dew' | null) => void;
  projects: AtlasProject[];
  setProjects: React.Dispatch<React.SetStateAction<AtlasProject[]>>;
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
  handleCreateProject: (name: string, description?: string) => AtlasProject;
  handleDeleteProject: (projectId: string) => void;
  handleRenameProject: (projectId: string, newName: string) => void;
}

const AtlasAgentContext = createContext<AtlasAgentContextValue | null>(null);

export function AtlasAgentProvider({ children }: { children: React.ReactNode }) {
  const value = useAtlasAgent();
  return (
    <AtlasAgentContext.Provider value={value}>
      {children}
    </AtlasAgentContext.Provider>
  );
}

export function useOptionalAtlasAgentContext(): AtlasAgentContextValue | null {
  return useContext(AtlasAgentContext);
}

export function useAtlasAgentContext(): AtlasAgentContextValue {
  const ctx = useContext(AtlasAgentContext);
  if (!ctx) {
    throw new Error('useAtlasAgentContext must be used within AtlasAgentProvider');
  }
  return ctx;
}

// Backward compatibility aliases
export const AiCommandCenterProvider = AtlasAgentProvider;
export const useAiCommandCenterContext = useAtlasAgentContext;
export type { AtlasAgentContextValue as AiCommandCenterContextValue };
