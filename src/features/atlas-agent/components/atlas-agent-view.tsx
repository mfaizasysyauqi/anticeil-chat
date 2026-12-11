import React, { useState, useRef, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { cn } from '@/shared/utils';
import { LAYOUT_PAGE_SPACING } from '@/lib/layout-constants';
import type {
  AiMessage,
  AiSession,
  AtlasProject,
} from '../types';
import { getStoredAiConfig, saveStoredAiModel, getAvailableModelsForConfig, DEFAULT_AI_MODEL } from '../services/ai-storage';
import { useTranslation } from '@/core/i18n';
import { useAtlasToolExecution } from '../hooks/use-atlas-tool-execution';
import { useArtifactPanelResize } from '../hooks/use-artifact-panel-resize';
import { useAutoResizeTextarea } from '../hooks/use-auto-resize-textarea';
import { ArtifactPanel } from './artifact-panel';
import { AtlasAgentOverlays } from './atlas-agent-overlays';
import { useLatestArtifact } from '../hooks/use-latest-artifact';
import { collectRecentFiles } from '../utils/collect-recent-files';
import {
  getAiCreditsStatus,
  openUpgradeSubscription,
  type AiCreditsStatus,
} from '../services/ai-credits-service';
import { hasProAiModelAccess, isProAiModelId } from '@/features/billing/lib/plan-entitlements';
import { AtlasAgentHeader } from './atlas-agent-header';
import { useOptionalAtlasAgentContext } from '../context/atlas-agent-context';
import { useResponsive } from '@/core/hooks/use-responsive';
import { AtlasAgentChatFeed } from './atlas-agent-chat-feed';
import { AtlasAgentCommandDock } from './atlas-agent-command-dock';
import { useAtlasWorkspaceSync } from '../hooks/use-atlas-workspace-sync';
import { useAtlasAiCreditsEvents } from '../hooks/use-atlas-ai-credits-events';
import { useAtlasSendMessage } from '../hooks/use-atlas-send-message';
import { buildAtlasSystemContext } from '../utils/build-atlas-system-context';

export interface AtlasAgentViewProps {
  sessions?: AiSession[];
  activeSessionId?: string | null;
  onCreateNewSession?: (title?: string) => Promise<AiSession | null> | AiSession | null;
  onUpdateSessionMessages?: (sessionId: string, messages: AiMessage[]) => void;
  onClearSessionMessages?: (sessionId: string) => void;
  onDeleteSession?: (sessionId: string) => void;
  onRenameSession?: (sessionId: string, newTitle: string) => void | Promise<void>;
  onTogglePinSession?: (sessionId: string) => void | Promise<void>;
  colonies: any[];
  channels: any[];
  members: any[];
  friends: any;
  currentUser?: any;
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
  onLaunchActivity?: (appId: string, fromChat?: boolean, channelId?: string, colonyId?: string) => void;
  onLaunchStandalone?: (appId: string) => void;
  onOpenApps?: () => void;
  onSendMessageToChannel?: (channelId: string, content: string) => Promise<any> | any;
  onSendDirectMessage?: (recipientIdOrName: string, content: string) => Promise<any> | any;
  onNavigateToChannel?: (colonyId: string, channelId: string) => void;
  onNavigateToDM?: (memberId: string) => void;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

export function AtlasAgentView(props: AtlasAgentViewProps) {
  const { t } = useTranslation();
  const contextValue = useOptionalAtlasAgentContext();

  const sessions = props.sessions || contextValue?.sessions || [];
  const activeSessionId = props.activeSessionId ?? contextValue?.activeSessionId ?? null;
  const onCreateNewSession = props.onCreateNewSession || contextValue?.handleCreateNewSession;
  const onUpdateSessionMessages = props.onUpdateSessionMessages || contextValue?.handleUpdateSessionMessages || (() => {});
  const onClearSessionMessages = props.onClearSessionMessages || contextValue?.handleClearSessionMessages || (() => {});
  const onDeleteSession = props.onDeleteSession || contextValue?.handleDeleteSession || (() => {});
  const onRenameSession = props.onRenameSession || contextValue?.handleRenameSession || (() => {});
  const onTogglePinSession = props.onTogglePinSession || contextValue?.handleTogglePinSession || (() => {});

  const {
    colonies,
    channels,
    members,
    friends,
    currentUser,
    onOpenSidebar,
    horizontalPadding = LAYOUT_PAGE_SPACING.HORIZONTAL,
    onLaunchActivity,
    onOpenApps,
    onSendMessageToChannel,
    onSendDirectMessage,
    onNavigateToChannel: _onNavigateToChannel,
    onNavigateToDM: _onNavigateToDM,
    requireAuth,
  } = props;
  const [inputPrompt, setInputPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const { isMobile } = useResponsive();

  const { artifactWidth, isResizingArtifact, handleArtifactResizeStart, handleArtifactResizeReset } =
    useArtifactPanelResize(workspaceRef);

  useAutoResizeTextarea({ textareaRef, value: inputPrompt });

  const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0];
  const messages = activeSession?.messages || [];

  const { latestArtifact, activeArtifact, setActiveArtifact } = useLatestArtifact({
    messages,
    activeSessionId,
  });

  const [aiConfig, setAiConfig] = useState(() => getStoredAiConfig());
  const availableModels = useMemo(() => getAvailableModelsForConfig(), [aiConfig]);
  const [selectedModel, setSelectedModel] = useState<string>(() => aiConfig.model || DEFAULT_AI_MODEL);
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [localProjects, setLocalProjects] = useState<AtlasProject[]>(() => {
    try {
      const raw = localStorage.getItem('anticeil_atlas_projects');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [localActiveProjectId, setLocalActiveProjectId] = useState<string | null>(null);
  const projects = contextValue?.projects ?? localProjects;
  const setProjects = contextValue?.setProjects ?? setLocalProjects;
  const activeProjectId = contextValue ? contextValue.activeProjectId : localActiveProjectId;
  const setActiveProjectId = contextValue?.setActiveProjectId ?? setLocalActiveProjectId;
  const [activeSkills, setActiveSkills] = useState<string[]>([]);
  const [enabledSkills, setEnabledSkills] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('anticeil_atlas_enabled_skills');
      return raw ? JSON.parse(raw) : ['docx', 'pdf', 'pptx', 'xlsx'];
    } catch {
      return ['docx', 'pdf', 'pptx', 'xlsx'];
    }
  });
  const [connectedApps, setConnectedApps] = useState<string[]>([]);
  const [githubAccount, setGithubAccount] = useState<{ login?: string | null; avatarUrl?: string | null } | null>(null);
  const [connectingAppId, setConnectingAppId] = useState<string | null>(null);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [localManageModalSection, setLocalManageModalSection] = useState<'connectors' | 'ai-credits' | 'dew' | null>(null);
  const manageModalSection = contextValue ? contextValue.manageModalSection : localManageModalSection;
  const setManageModalSection = contextValue?.setManageModalSection ?? setLocalManageModalSection;

  const recentFiles = useMemo(
    () => collectRecentFiles({ attachedFiles, sessions }),
    [attachedFiles, sessions],
  );

  const [creditsStatus, setCreditsStatus] = useState<AiCreditsStatus>(() => getAiCreditsStatus());
  const [isCreditsDialogOpen, setIsCreditsDialogOpen] = useState(false);

  useAtlasWorkspaceSync({
    currentUser,
    projects,
    setProjects,
    enabledSkills,
    setEnabledSkills,
    setConnectedApps,
    setGithubAccount,
    setCreditsStatus,
    t,
  });

  useAtlasAiCreditsEvents({ setCreditsStatus });

  const handleSelectModel = (modelId: string) => {
    if (isProAiModelId(modelId) && !hasProAiModelAccess()) {
      toast.info(t('Model AI Pro (120B / Reasoning / Pro) membutuhkan paket Nectar VIP atau Royal Enterprise.'));
      openUpgradeSubscription('nectar_boost');
      return;
    }
    setSelectedModel(modelId);
    saveStoredAiModel(modelId);
    setAiConfig(getStoredAiConfig());
    const found = availableModels.find((m) => m.id === modelId);
    toast.success(t('Model aktif diubah ke {{model}}', { model: found?.name || modelId }));
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const newFiles = Array.from(files);
    setAttachedFiles((prev) => [...prev, ...newFiles]);
    toast.success(t('{{count}} berkas ditambahkan', { count: newFiles.length }));
    e.target.value = '';
  };

  const handleRemoveFile = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    const handlePreset = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail) {
        handleSendMessage(detail);
      }
    };
    window.addEventListener('anticeil_ai_preset_prompt', handlePreset);
    return () => window.removeEventListener('anticeil_ai_preset_prompt', handlePreset);
  }, [activeSession, isLoading]);

  const systemContext = buildAtlasSystemContext({
    colonies,
    channels,
    members,
    friends,
    currentUser,
    projects,
    activeProjectId,
    activeSkills,
    enabledSkills,
    connectedApps,
  });

  const { handleSendMessage } = useAtlasSendMessage({
    currentUser,
    requireAuth,
    inputPrompt,
    setInputPrompt,
    attachedFiles,
    setAttachedFiles,
    isLoading,
    setIsLoading,
    selectedModel,
    activeSession,
    onCreateNewSession,
    onUpdateSessionMessages,
    setIsCreditsDialogOpen,
    setCreditsStatus,
    setActiveArtifact,
    aiConfig,
    systemContext,
    t,
  });

  const { handleExecuteTool, updateToolCallStatus } = useAtlasToolExecution({
    activeSession,
    currentUser,
    colonies,
    channels,
    onOpenApps,
    onLaunchActivity,
    onLaunchStandalone: props.onLaunchStandalone,
    onSendMessageToChannel,
    onSendDirectMessage,
    onUpdateSessionMessages,
    t,
  });

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 min-w-0 w-full bg-background relative overflow-hidden select-none">
      <AtlasAgentHeader
        onOpenSidebar={onOpenSidebar}
        horizontalPadding={horizontalPadding}
        activeSessionTitle={activeSession?.title}
        isPinned={activeSession?.isPinned}
        onTogglePin={activeSession ? () => onTogglePinSession(activeSession.id) : undefined}
        onRename={activeSession ? (newTitle) => onRenameSession(activeSession.id, newTitle) : undefined}
        onDeleteSession={activeSession ? () => onDeleteSession(activeSession.id) : undefined}
        onClearSessionMessages={activeSession ? () => onClearSessionMessages(activeSession.id) : undefined}
        hasMessages={messages.length > 0}
        hasActiveArtifact={Boolean(activeArtifact || latestArtifact)}
        onToggleArtifactPanel={() => setActiveArtifact((prev) => (prev ? null : latestArtifact))}
        creditsStatus={creditsStatus}
        onOpenCreditsDialog={() => setIsCreditsDialogOpen(true)}
      />

      <div ref={workspaceRef} className="flex flex-1 min-h-0 w-full overflow-hidden relative">
        <div
          className={cn(
            'flex flex-col min-h-0 min-w-0 bg-background overflow-hidden',
            !isResizingArtifact && 'transition-all duration-150',
            activeArtifact
              ? 'hidden md:flex border-r border-border/80'
              : 'flex-1 w-full',
            activeArtifact && (artifactWidth ? 'flex-1' : 'md:basis-1/2 md:w-1/2 md:flex-1')
          )}
        >
          <AtlasAgentChatFeed
            messages={messages}
            isLoading={isLoading}
            messagesEndRef={messagesEndRef}
            currentUser={currentUser}
            handleExecuteTool={handleExecuteTool}
            updateToolCallStatus={updateToolCallStatus}
            setActiveArtifact={setActiveArtifact}
            activeArtifact={activeArtifact}
            onSendPrompt={handleSendMessage}
            horizontalPadding={horizontalPadding}
            t={t}
          />

          <AtlasAgentCommandDock
            inputPrompt={inputPrompt}
            setInputPrompt={setInputPrompt}
            attachedFiles={attachedFiles}
            activeProjectId={activeProjectId}
            projects={projects}
            setActiveProjectId={setActiveProjectId}
            activeSkills={activeSkills}
            setActiveSkills={setActiveSkills}
            availableModels={availableModels}
            selectedModel={selectedModel}
            onSelectModel={handleSelectModel}
            isLoading={isLoading}
            onSubmit={() => handleSendMessage()}
            onFileSelect={handleFileSelect}
            onRemoveFile={handleRemoveFile}
            fileInputRef={fileInputRef}
            textareaRef={textareaRef}
            onOpenManageModal={setManageModalSection}
            onOpenCreditsDialog={() => setIsCreditsDialogOpen(true)}
            onCreateProject={() => setIsCreateProjectOpen(true)}
            recentFiles={recentFiles}
            currentUser={currentUser}
            requireAuth={requireAuth}
            horizontalPadding={horizontalPadding}
            t={t}
          />
        </div>

        {activeArtifact && (
          <ArtifactPanel
            artifact={activeArtifact}
            artifactWidth={artifactWidth}
            isResizingArtifact={isResizingArtifact}
            isMobile={isMobile}
            onClose={() => setActiveArtifact(null)}
            onResizeStart={handleArtifactResizeStart}
            onResizeReset={handleArtifactResizeReset}
            t={t}
          />
        )}
      </div>

      <AtlasAgentOverlays
        isCreditsDialogOpen={isCreditsDialogOpen}
        setIsCreditsDialogOpen={setIsCreditsDialogOpen}
        creditsStatus={creditsStatus}
        isCreateProjectOpen={isCreateProjectOpen}
        setIsCreateProjectOpen={setIsCreateProjectOpen}
        contextValue={contextValue}
        projects={projects}
        setLocalProjects={setLocalProjects}
        setActiveProjectId={setActiveProjectId}
        manageModalSection={manageModalSection}
        setManageModalSection={setManageModalSection}
        connectedApps={connectedApps}
        setConnectedApps={setConnectedApps}
        connectingAppId={connectingAppId}
        setConnectingAppId={setConnectingAppId}
        githubAccount={githubAccount}
        setGithubAccount={setGithubAccount}
        currentUser={currentUser}
      />
    </div>
  );
}


export default AtlasAgentView;

export const AiCommandCenterView = AtlasAgentView;
export type AiCommandCenterViewProps = AtlasAgentViewProps;
