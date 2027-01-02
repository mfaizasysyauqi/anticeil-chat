import type React from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { useEffect, useState } from 'react';
import { cn } from '@/shared/utils/index';
import type { AiArtifact, AiEffortLevel, AiMessage, AiModelOption, AiToolCall, AtlasProject } from '@/shared/contracts/atlas-agent/index';
import type { AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';
import { AtlasAgentChatFeed } from '@/shared/ui/atlas/atlas-agent-chat-feed.tsx';
import { AtlasAgentCommandDock } from '@/shared/ui/atlas/atlas-agent-command-dock.tsx';
import { ArtifactPanel } from '@/shared/ui/atlas/artifact-panel.tsx';
import { ChromeLivePreviewPanel, useChromeLivePreview } from '@/shared/ui/atlas/chrome-live-preview-panel.tsx';
import {
  DEFAULT_STANDARD_AI_MODEL,
  getEffortDisplayName,
  getModelDisplayName,
} from '@/shared/api/atlas-agent/ai-model-catalog';

interface AtlasAgentWorkspaceProps {
  workspaceRef: React.RefObject<HTMLDivElement>;
  isResizingArtifact: boolean;
  activeArtifact: AiArtifact | null;
  artifactWidth: number | null;
  isMobile: boolean;
  setActiveArtifact: Dispatch<SetStateAction<AiArtifact | null>>;
  messages: AiMessage[];
  isLoading: boolean;
  messagesEndRef: React.RefObject<HTMLDivElement>;
  currentUser: any;
  handleExecuteTool: (messageId: string, toolCall: AiToolCall) => void;
  updateToolCallStatus: (
    messageId: string,
    toolCallId: string,
    status: 'executed' | 'cancelled',
    result?: any,
  ) => void;
  applyFolderPlan: (messageId: string, toolCall: AiToolCall) => void | Promise<void>;
  undoFolderPlan: (messageId: string, toolCall: AiToolCall) => void | Promise<void>;
  handleSendMessage: (promptToSend?: string) => Promise<void>;
  onRevertMessage: (messageId: string) => void;
  horizontalPadding: string;
  t: (key: string, params?: Record<string, any>) => string;
  inputPrompt: string;
  setInputPrompt: Dispatch<SetStateAction<string>>;
  attachedFiles: File[];
  activeProjectId: string | null;
  projects: AtlasProject[];
  setActiveProjectId: (id: string | null) => void;
  activeSkills: string[];
  setActiveSkills: Dispatch<SetStateAction<string[]>>;
  availableModels: AiModelOption[];
  selectedModel: string;
  handleSelectModel: (modelId: string) => void;
  selectedEffort: AiEffortLevel;
  onSelectEffort: (effort: AiEffortLevel) => void;
  generationMode: 'llm' | 'tts';
  onChangeGenerationMode: (mode: 'llm' | 'tts') => void;
  selectedVoiceId: string;
  onSelectVoice: (voiceId: string) => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  onOpenAddons?: (section: AtlasAddonsSection) => void;
  onOpenCredits: () => void;
  setIsCreateProjectOpen: Dispatch<SetStateAction<boolean>>;
  recentFiles: Array<{ name: string; size?: number }>;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  handleFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleRemoveFile: (index: number) => void;
  handleArtifactResizeStart: (e: React.MouseEvent) => void;
  handleArtifactResizeReset: () => void;
}

export function AtlasAgentWorkspace({
  workspaceRef,
  isResizingArtifact,
  activeArtifact,
  artifactWidth,
  isMobile,
  setActiveArtifact,
  messages,
  isLoading,
  messagesEndRef,
  currentUser,
  handleExecuteTool,
  updateToolCallStatus,
  applyFolderPlan,
  undoFolderPlan,
  handleSendMessage,
  onRevertMessage,
  horizontalPadding,
  t,
  inputPrompt,
  setInputPrompt,
  attachedFiles,
  activeProjectId,
  projects,
  setActiveProjectId,
  activeSkills,
  setActiveSkills,
  availableModels,
  selectedModel,
  handleSelectModel,
  selectedEffort,
  onSelectEffort,
  generationMode,
  onChangeGenerationMode,
  selectedVoiceId,
  onSelectVoice,
  fileInputRef,
  textareaRef,
  onOpenAddons,
  onOpenCredits,
  setIsCreateProjectOpen,
  recentFiles,
  requireAuth,
  handleFileSelect,
  handleRemoveFile,
  handleArtifactResizeStart,
  handleArtifactResizeReset,
}: AtlasAgentWorkspaceProps) {
  const chromePreview = useChromeLivePreview();
  const [hideChromePreview, setHideChromePreview] = useState(false);
  useEffect(() => {
    if (chromePreview?.updatedAt) setHideChromePreview(false);
  }, [chromePreview?.updatedAt]);
  const showChromePreview = Boolean(!activeArtifact && chromePreview && !hideChromePreview);
  const hasRightPane = Boolean(activeArtifact || showChromePreview);

  return (
    <div ref={workspaceRef} className="flex flex-1 min-h-0 w-full overflow-hidden relative">
      <div
        className={cn(
          'flex flex-col min-h-0 min-w-0 bg-background overflow-hidden',
          !isResizingArtifact && 'transition-all duration-150',
          hasRightPane
            ? 'hidden md:flex border-r border-border/80'
            : 'flex-1 w-full',
          hasRightPane && (artifactWidth && activeArtifact ? 'flex-1' : 'md:basis-1/2 md:w-1/2 md:flex-1')
        )}
      >
        <AtlasAgentChatFeed
          messages={messages}
          isLoading={isLoading}
          messagesEndRef={messagesEndRef}
          currentUser={currentUser}
          handleExecuteTool={handleExecuteTool}
          updateToolCallStatus={updateToolCallStatus}
          applyFolderPlan={applyFolderPlan}
          undoFolderPlan={undoFolderPlan}
          setActiveArtifact={setActiveArtifact}
          activeArtifact={activeArtifact}
          onSendPrompt={handleSendMessage}
          onRevertMessage={onRevertMessage}
          horizontalPadding={horizontalPadding}
          modelLabel={selectedModel === DEFAULT_STANDARD_AI_MODEL ? getEffortDisplayName(selectedEffort) : getModelDisplayName(selectedModel)}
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
          selectedEffort={selectedEffort}
          onSelectEffort={onSelectEffort}
          generationMode={generationMode}
          onChangeGenerationMode={onChangeGenerationMode}
          selectedVoiceId={selectedVoiceId}
          onSelectVoice={onSelectVoice}
          isLoading={isLoading}
          onSubmit={() => handleSendMessage()}
          onFileSelect={handleFileSelect}
          onRemoveFile={handleRemoveFile}
          fileInputRef={fileInputRef}
          textareaRef={textareaRef}
          onOpenManageModal={onOpenAddons}
          onOpenCreditsDialog={onOpenCredits}
          onCreateProject={() => setIsCreateProjectOpen(true)}
          recentFiles={recentFiles}
          currentUser={currentUser}
          requireAuth={requireAuth}
          horizontalPadding={horizontalPadding}
          t={t}
        />
      </div>

      {activeArtifact ? (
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
      ) : showChromePreview && chromePreview ? (
        <ChromeLivePreviewPanel
          preview={chromePreview}
          onClose={() => setHideChromePreview(true)}
        />
      ) : null}
    </div>
  );
}
