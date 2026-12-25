import React, { useState, useRef, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import type {
  AiEffortLevel,
  AtlasProject,
} from '@/shared/contracts/atlas-agent/index';
import {
  getStoredAiConfig,
  saveStoredAiModel,
  getAvailableModelsForConfig,
  DEFAULT_AI_MODEL,
  AI_EFFORT_OPTIONS,
  getStoredAiEffort,
  saveStoredAiEffort,
} from '@/shared/api/atlas-agent/ai-storage';
import { atlasVoicePreference } from '@/shared/utils/atlas/atlas-voice-preference';
import { useTranslation } from '@/core/i18n/index';
import { useAtlasToolExecution } from '@/shared/hooks/atlas/use-atlas-tool-execution.ts';
import { useArtifactPanelResize } from '@/shared/hooks/atlas/use-artifact-panel-resize.ts';
import { useAutoResizeTextarea } from '@/shared/hooks/atlas/use-auto-resize-textarea.ts';
import { AtlasAgentOverlays } from '@/shared/ui/atlas/atlas-agent-overlays.tsx';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { useLatestArtifact } from '@/shared/hooks/atlas/use-latest-artifact.ts';
import { collectRecentFiles } from '@/shared/utils/atlas/collect-recent-files.ts';
import {
  getAiCreditsStatus,
  type AiCreditsStatus,
} from '@/shared/api/atlas-agent/ai-credits-service';
import { AtlasAgentHeader } from '@/shared/ui/atlas/atlas-agent-header.tsx';
import { useOptionalAtlasAgentContext } from '@/shared/ui/atlas/atlas-agent-context';
import { useResponsive } from '@/core/hooks/use-responsive';
import { useAtlasWorkspaceSync } from '@/shared/hooks/atlas/use-atlas-workspace-sync.ts';
import { useAtlasMemory } from '@/shared/hooks/atlas/use-atlas-memory.ts';
import { useAtlasSchedule } from '@/shared/hooks/atlas/use-atlas-schedule.ts';
import { useAtlasAiCreditsEvents } from '@/shared/hooks/atlas/use-atlas-ai-credits-events.ts';
import { useAtlasSendMessage } from '@/shared/hooks/atlas/use-atlas-send-message.ts';
import { buildAtlasSystemContext } from '@/shared/utils/atlas/build-atlas-system-context.ts';
import { AtlasAgentWorkspace } from '@/shared/ui/atlas/atlas-agent-workspace.tsx';
import { AtlasAddonsPage } from '@/shared/ui/atlas/atlas-addons-page.tsx';
import { AtlasAddonsDialog } from '@/shared/ui/atlas/atlas-addons-dialog.tsx';
import type { AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';
import { useAtlasConnectorActions } from '@/shared/hooks/atlas/use-atlas-connector-actions.ts';
import { useChatPrefs } from '@/shared/hooks/chat-prefs-api';
import { useFolderOrganizer } from '@/shared/hooks/folders/use-folder-organizer';
import { folderPlanUtils } from '@/shared/utils/folders/folder-plan';
import { buildMcpToolDefinitions } from '@/shared/utils/atlas/build-mcp-tool-definitions.ts';
import { mcpServersApi, type McpServerDto } from '@/shared/api/user-settings/mcp-servers-api';
import { ConnectAppTokenDialog } from '@/shared/ui/user-settings/tabs/games-apps/connect-app-token-dialog';
import { gamesAppsApi } from '@/shared/api/user-settings/games-apps-api';
import type { ConnectedPlatformItem } from '@/shared/contracts/user-settings/platforms';
import type { AtlasAgentViewProps } from '@/shared/ui/atlas/atlas-agent-view-types';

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
    dmChannels,
    currentUser,
    onOpenSidebar,
    horizontalPadding = LAYOUT_PAGE_SPACING.HORIZONTAL,
    onLaunchAntApp,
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

  const [isAddonsDialogOpen, setIsAddonsDialogOpen] = useState(false);
  const [addonsDialogSection, setAddonsDialogSection] = useState<AtlasAddonsSection>('connectors');

  const openAddonsDialog = (section: AtlasAddonsSection) => {
    setAddonsDialogSection(section);
    setIsAddonsDialogOpen(true);
  };

  useEffect(() => {
    const onOpenAddonsDialog = (event: Event) => {
      const customEvent = event as CustomEvent<{ section?: AtlasAddonsSection }>;
      setAddonsDialogSection(customEvent.detail?.section || 'connectors');
      setIsAddonsDialogOpen(true);
      event.preventDefault();
    };
    window.addEventListener('anticeil_open_atlas_addons_dialog', onOpenAddonsDialog);
    return () => window.removeEventListener('anticeil_open_atlas_addons_dialog', onOpenAddonsDialog);
  }, []);

  const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0];
  const messages = activeSession?.messages || [];

  useEffect(() => {
    setIsLoading(false);
  }, [activeSessionId]);

  const { latestArtifact, activeArtifact, setActiveArtifact } = useLatestArtifact({
    messages,
    activeSessionId,
  });

  const [aiConfig, setAiConfig] = useState(() => getStoredAiConfig());
  const [aiModelsVersion, setAiModelsVersion] = useState(0);
  useEffect(() => {
    const sync = () => {
      setAiModelsVersion((v) => v + 1);
      const cfg = getStoredAiConfig();
      setAiConfig(cfg);
      setSelectedModel(cfg.model);
    };
    window.addEventListener('anticeil_ai_models_changed', sync);
    window.addEventListener('anticeil_subscription_changed', sync);
    return () => {
      window.removeEventListener('anticeil_ai_models_changed', sync);
      window.removeEventListener('anticeil_subscription_changed', sync);
    };
  }, []);
  const availableModels = useMemo(
    () => getAvailableModelsForConfig(),
    [aiConfig, aiModelsVersion]
  );
  const [selectedModel, setSelectedModel] = useState<string>(() => aiConfig.model || DEFAULT_AI_MODEL);
  const [aiEffort, setAiEffort] = useState<AiEffortLevel>(() => getStoredAiEffort());
  const [generationMode, setGenerationMode] = useState<'llm' | 'tts'>('llm');
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(
    () => atlasVoicePreference.read() ?? 'kokoro_af_heart',
  );
  const handleSelectVoice = (voiceId: string) => {
    setSelectedVoiceId(voiceId);
    atlasVoicePreference.write(voiceId);
  };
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
  const [mcpServers, setMcpServers] = useState<McpServerDto[]>([]);
  const [tokenPlatform, setTokenPlatform] = useState<ConnectedPlatformItem | null>(null);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);

  const recentFiles = useMemo(
    () => collectRecentFiles({ attachedFiles, sessions }),
    [attachedFiles, sessions],
  );

  const [creditsStatus, setCreditsStatus] = useState<AiCreditsStatus>(() => getAiCreditsStatus());
  const atlasMemory = useAtlasMemory();
  const atlasSchedule = useAtlasSchedule();

  const { prefs, createList, toggleListItem, updateList, deleteList } = useChatPrefs(currentUser?.id);
  const folderOrganizer = useFolderOrganizer({
    prefs,
    createList,
    toggleListItem,
    updateList,
    deleteList,
  });
  const folderCandidates = useMemo(
    () => folderPlanUtils.buildFolderCandidates({ friends, colonies, dmChannels }),
    [friends, colonies, dmChannels],
  );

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

  useEffect(() => {
    mcpServersApi
      .list()
      .then(setMcpServers)
      .catch(() => {});
  }, []);

  const mcpToolDefinitions = useMemo(() => buildMcpToolDefinitions(mcpServers), [mcpServers]);

  const { handleToggleConnector } = useAtlasConnectorActions({
    currentUser,
    connectedApps,
    setConnectedApps,
    connectingAppId,
    setConnectingAppId,
    setGithubAccount,
    t,
  });

  const handleSelectModel = (modelId: string) => {
    setSelectedModel(modelId);
    saveStoredAiModel(modelId);
    setAiConfig(getStoredAiConfig());
    const found = availableModels.find((m) => m.id === modelId);
    toast.success(t('Model aktif diubah ke {{model}}', { model: found?.name || modelId }));
  };

  const handleSelectEffort = (effort: AiEffortLevel) => {
    setAiEffort(effort);
    saveStoredAiEffort(effort);
    const found = AI_EFFORT_OPTIONS.find((option) => option.id === effort);
    toast.success(t('Tingkat usaha AI diubah ke {{effort}}', { effort: found?.name || effort }));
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

  const systemContext = {
    ...buildAtlasSystemContext({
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
      dmChannels,
      lists: prefs.lists,
      memories: atlasMemory.memories,
    }),
    mcpTools: mcpToolDefinitions.tools,
    mcpToolMap: mcpToolDefinitions.toolMap,
    effort: aiEffort,
  };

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
    onOpenCredits: () => openAddonsDialog('ai-credits'),
    setCreditsStatus,
    setActiveArtifact,
    aiConfig,
    systemContext,
    generationMode,
    selectedVoiceId,
    t,
  });

  const [pendingRevertId, setPendingRevertId] = useState<string | null>(null);

  const handleRevertMessage = (messageId: string) => setPendingRevertId(messageId);

  const confirmRevertMessage = () => {
    if (!pendingRevertId || !activeSession) return;
    const index = messages.findIndex((message) => message.id === pendingRevertId);
    if (index !== -1) {
      const target = messages[index];
      onUpdateSessionMessages(activeSession.id, messages.slice(0, index));
      if (target.role === 'user') setInputPrompt(target.content);
      setActiveArtifact(null);
      setIsLoading(false);
      requestAnimationFrame(() => textareaRef.current?.focus());
    }
    setPendingRevertId(null);
  };

  const { handleExecuteTool, updateToolCallStatus, applyFolderPlan, undoFolderPlan } =
    useAtlasToolExecution({
      activeSession,
      currentUser,
      colonies,
      channels,
      folderOrganizer,
      folderCandidates,
      mcpToolMap: mcpToolDefinitions.toolMap,
      onOpenApps,
      onLaunchAntApp,
      onLaunchStandalone: props.onLaunchStandalone,
      onSendMessageToChannel,
      onSendDirectMessage,
      onSearchMeetingNotes: props.onSearchMeetingNotes,
      onGetMeetingNote: props.onGetMeetingNote,
      onToolResult: ({ toolName, message, messages }) => {
        const prompt = `${t('Hasil tool {{toolName}}:', { toolName })}\n\n${message}\n\n${t('Gunakan hasil di atas untuk menjawab permintaan saya sebelumnya.')}`;
        handleSendMessage(prompt, messages).catch(() => undefined);
      },
      onUpdateSessionMessages,
      t,
    });

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 min-w-0 w-full bg-background relative overflow-hidden select-none">
      {props.addonsSection && props.onOpenAddons && props.onCloseAddons ? (
        <>
        <AtlasAddonsPage
          section={props.addonsSection}
          onBack={props.onCloseAddons}
          onOpenSidebar={onOpenSidebar}
          creditsStatus={creditsStatus}
          connectedApps={connectedApps}
          connectingAppId={connectingAppId}
          githubAccount={githubAccount}
          onToggleConnector={handleToggleConnector}
          onConnectToken={setTokenPlatform}
          memory={atlasMemory}
          schedule={atlasSchedule}
          modelId={selectedModel}
          mcpServers={mcpServers}
          setMcpServers={setMcpServers}
        />

        <ConnectAppTokenDialog
          platform={tokenPlatform}
          onOpenChange={(open) => {
            if (!open) setTokenPlatform(null);
          }}
          onConnected={async () => {
            const connections = await gamesAppsApi.getUserConnections();
            setConnectedApps((prev) =>
              Array.from(new Set([...prev, ...connections.map((connection) => connection.platformId)])),
            );
          }}
        />
        </>
      ) : (
        <>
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
            applyFolderPlan={applyFolderPlan}
            undoFolderPlan={undoFolderPlan}
            handleSendMessage={handleSendMessage}
            onRevertMessage={handleRevertMessage}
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
            selectedEffort={aiEffort}
            onSelectEffort={handleSelectEffort}
            generationMode={generationMode}
            onChangeGenerationMode={setGenerationMode}
            selectedVoiceId={selectedVoiceId}
            onSelectVoice={handleSelectVoice}
            fileInputRef={fileInputRef}
            textareaRef={textareaRef}
            onOpenAddons={openAddonsDialog}
            onOpenCredits={() => openAddonsDialog('ai-credits')}
            setIsCreateProjectOpen={setIsCreateProjectOpen}
            recentFiles={recentFiles}
            requireAuth={requireAuth}
            handleFileSelect={handleFileSelect}
            handleRemoveFile={handleRemoveFile}
            handleArtifactResizeStart={handleArtifactResizeStart}
            handleArtifactResizeReset={handleArtifactResizeReset}
          />
        </>
      )}

      <AtlasAddonsDialog
        open={isAddonsDialogOpen}
        onOpenChange={setIsAddonsDialogOpen}
        section={addonsDialogSection}
        onSectionChange={setAddonsDialogSection}
        creditsStatus={creditsStatus}
        connectedApps={connectedApps}
        connectingAppId={connectingAppId}
        githubAccount={githubAccount}
        onToggleConnector={handleToggleConnector}
        memory={atlasMemory}
        schedule={atlasSchedule}
        modelId={selectedModel}
        mcpServers={mcpServers}
        setMcpServers={setMcpServers}
      />

      <AtlasAgentOverlays
        isCreateProjectOpen={isCreateProjectOpen}
        setIsCreateProjectOpen={setIsCreateProjectOpen}
        contextValue={contextValue}
        projects={projects}
        setLocalProjects={setLocalProjects}
        setActiveProjectId={setActiveProjectId}
      />

      <ConfirmDialog
        open={pendingRevertId !== null}
        onClose={() => setPendingRevertId(null)}
        onConfirm={confirmRevertMessage}
        title={t('Kembalikan Percakapan?')}
        description={t(
          'Apakah Anda yakin ingin mengembalikan percakapan ke pesan ini? Semua pesan setelahnya akan dihapus dari chat ini, dan teks pesan akan masuk ke kolom input untuk diedit ulang.'
        )}
        confirmLabel={t('Ya, Kembalikan')}
        cancelLabel={t('Batal')}
        variant="destructive"
      />
    </div>
  );
}


export default AtlasAgentView;

export const AiCommandCenterView = AtlasAgentView;
export type AiCommandCenterViewProps = AtlasAgentViewProps;
export type { AtlasAgentViewProps };
