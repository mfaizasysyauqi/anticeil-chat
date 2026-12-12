import type { Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import type { AiArtifact, AiEngineConfig, AiMessage, AiSession, AiSystemContext } from '@/features/atlas-agent/domain/entities/index';
import { formatFileSize } from '@/features/atlas-agent/utils/format-file-size';
import { parseArtifactsFromMessage } from '@/features/atlas-agent/utils/artifact-parser';
import { executeAtlasAgentCommand } from '@/features/atlas-agent/services/atlas-agent-service';
import {
  getAiCreditsStatus,
  openUpgradeSubscription,
  syncAiCreditsFromServer,
  type AiCreditsStatus,
} from '@/features/atlas-agent/services/ai-credits-service';
import { hasProAiModelAccess, isProAiModelId } from '@/shared/contracts/billing/plan-entitlements';

export function useAtlasSendMessage({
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
}: {
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  inputPrompt: string;
  setInputPrompt: Dispatch<SetStateAction<string>>;
  attachedFiles: File[];
  setAttachedFiles: Dispatch<SetStateAction<File[]>>;
  isLoading: boolean;
  setIsLoading: Dispatch<SetStateAction<boolean>>;
  selectedModel: string;
  activeSession: AiSession;
  onCreateNewSession?: (title?: string) => Promise<AiSession | null> | AiSession | null;
  onUpdateSessionMessages: (sessionId: string, messages: AiMessage[]) => void;
  setIsCreditsDialogOpen: Dispatch<SetStateAction<boolean>>;
  setCreditsStatus: Dispatch<SetStateAction<AiCreditsStatus>>;
  setActiveArtifact: Dispatch<SetStateAction<AiArtifact | null>>;
  aiConfig: AiEngineConfig;
  systemContext: AiSystemContext;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  const handleSendMessage = async (promptToSend?: string) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleSendMessage(promptToSend),
        t('Pusat Komando AI'),
        t('Masuk ke Anticeil untuk berinteraksi dan mengeksekusi perintah AI.'),
      );
      return;
    }
    const rawText = (promptToSend || inputPrompt).trim();
    if ((!rawText && attachedFiles.length === 0) || isLoading) return;

    if (isProAiModelId(selectedModel) && !hasProAiModelAccess()) {
      toast.info(t('Model AI Pro membutuhkan paket Nectar VIP atau Royal Enterprise.'));
      openUpgradeSubscription('nectar_boost');
      return;
    }

    const currentCredits = getAiCreditsStatus();
    if (!currentCredits.canSend) {
      setIsCreditsDialogOpen(true);
      toast.error(t('Kredit AI harian dan saldo Dew Anda habis. Isi saldo Dew atau upgrade paket untuk melanjutkan.'));
      return;
    }

    setIsLoading(true);

    let targetSession: AiSession | null = activeSession;
    if (!targetSession && onCreateNewSession) {
      targetSession = await onCreateNewSession(rawText.slice(0, 36) || 'Berkas Lampiran');
    }
    if (!targetSession) {
      setIsLoading(false);
      return;
    }

    let textToSend = rawText;
    const filesToProcess = [...attachedFiles];
    setInputPrompt('');
    setAttachedFiles([]);

    if (filesToProcess.length > 0) {
      const fileSummaries = await Promise.all(
        filesToProcess.map(async (file) => {
          if (file.type.startsWith('text/') || file.name.match(/\.(txt|md|json|js|ts|tsx|jsx|css|html|csv)$/i)) {
            try {
              const content = await file.text();
              const truncated = content.length > 2500 ? content.slice(0, 2500) + '... (terpotong)' : content;
              return `\n[File: ${file.name}]\n\`\`\`\n${truncated}\n\`\`\``;
            } catch {
              return `\n[File: ${file.name} (${formatFileSize(file.size)})]`;
            }
          }
          return `\n[File: ${file.name} (${file.type || 'berkas'}, ${formatFileSize(file.size)})]`;
        })
      );
      textToSend = `${textToSend ? textToSend + '\n' : ''}${fileSummaries.join('\n')}`;
    }

    const userMessage: AiMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: textToSend,
      createdAt: new Date().toISOString(),
    };

    const currentMsgs = targetSession.messages || [];
    const updatedMessages = [...currentMsgs, userMessage];
    onUpdateSessionMessages(targetSession.id, updatedMessages);

    try {
      const currentConfig = {
        ...aiConfig,
        model: selectedModel,
      };

      const response = await executeAtlasAgentCommand({
        messages: updatedMessages,
        context: systemContext,
        config: currentConfig,
      });

      if (response.errorStatus === 402 || response.errorStatus === 403) {
        setIsCreditsDialogOpen(true);
      }
      syncAiCreditsFromServer().then(setCreditsStatus).catch(() => {});

      const { artifacts } = parseArtifactsFromMessage(response.replyText);

      const assistantMessage: AiMessage = {
        id: `msg_${Date.now()}_a`,
        role: 'assistant',
        content: response.replyText,
        createdAt: new Date().toISOString(),
        toolCalls: response.toolCalls,
        artifacts,
      };

      if (artifacts.length > 0) {
        setActiveArtifact(artifacts[0]);
      }

      onUpdateSessionMessages(targetSession.id, [...updatedMessages, assistantMessage]);
    } catch (err) {
      console.error('Failed to execute AI Command Center prompt:', err);
      toast.error(t('Gagal memproses perintah AI.'));
    } finally {
      setIsLoading(false);
    }
  };

  return { handleSendMessage };
}
