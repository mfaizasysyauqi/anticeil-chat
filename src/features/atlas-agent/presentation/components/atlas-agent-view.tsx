import React, { useState, useRef, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import type {
  AtlasProject,
} from '@/features/atlas-agent/domain/entities/index';
import { getStoredAiConfig, saveStoredAiModel, getAvailableModelsForConfig, DEFAULT_AI_MODEL } from '@/features/atlas-agent/services/ai-storage';
import { useTranslation } from '@/core/i18n/index';
import { useAtlasToolExecution } from '@/features/atlas-agent/presentation/hooks/use-atlas-tool-execution';
import { useArtifactPanelResize } from '@/features/atlas-agent/presentation/hooks/use-artifact-panel-resize';
import { useAutoResizeTextarea } from '@/features/atlas-agent/presentation/hooks/use-auto-resize-textarea';
import { AtlasAgentOverlays } from '@/features/atlas-agent/presentation/components/atlas-agent-overlays';
import { useLatestArtifact } from '@/features/atlas-agent/presentation/hooks/use-latest-artifact';
import { collectRecentFiles } from '@/features/atlas-agent/utils/collect-recent-files';
import {
  getAiCreditsStatus,
  openUpgradeSubscription,
  type AiCreditsStatus,
} from '@/features/atlas-agent/services/ai-credits-service';
import { hasProAiModelAccess, isProAiModelId } from '@/shared/contracts/billing/plan-entitlements';
import { AtlasAgentHeader } from '@/features/atlas-agent/presentation/components/atlas-agent-header';
import { useOptionalAtlasAgentContext } from '@/features/atlas-agent/presentation/context/atlas-agent-context';
import { useResponsive } from '@/core/hooks/use-responsive';
import { useAtlasWorkspaceSync } from '@/features/atlas-agent/presentation/hooks/use-atlas-workspace-sync';
import { useAtlasAiCreditsEvents } from '@/features/atlas-agent/presentation/hooks/use-atlas-ai-credits-events';
import { useAtlasSendMessage } from '@/features/atlas-agent/presentation/hooks/use-atlas-send-message';
import { buildAtlasSystemContext } from '@/features/atlas-agent/utils/build-atlas-system-context';
import { AtlasAgentWorkspace } from '@/features/atlas-agent/presentation/components/atlas-agent-workspace';
import type { AtlasAgentViewProps } from '@/features/atlas-agent/presentation/components/atlas-agent-view-types';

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

      <AtlasAgentWorkspace
        workspaceRef={workspaceRef}
        isResizingArtifact={isResizingArtifact}
        activeArtifact={activeArtifact}
        artifactWidth={artifactWidth}
        isMobile={isMobile}
        setActiveArtifact={setActiveArtifact}
        messages={messages}
        isLoading={isLoading}
        messagesEndRef={messagesEndRef}
        currentUser={currentUser}
        handleExecuteTool={handleExecuteTool}
        updateToolCallStatus={updateToolCallStatus}
        handleSendMessage={handleSendMessage}
        horizontalPadding={horizontalPadding}
        t={t}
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
        handleSelectModel={handleSelectModel}
        fileInputRef={fileInputRef}
        textareaRef={textareaRef}
        setManageModalSection={setManageModalSection}
        setIsCreditsDialogOpen={setIsCreditsDialogOpen}
        setIsCreateProjectOpen={setIsCreateProjectOpen}
        recentFiles={recentFiles}
        requireAuth={requireAuth}
        handleFileSelect={handleFileSelect}
        handleRemoveFile={handleRemoveFile}
        handleArtifactResizeStart={handleArtifactResizeStart}
        handleArtifactResizeReset={handleArtifactResizeReset}
      />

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
export type { AtlasAgentViewProps };
