import { useMutation } from '@tanstack/react-query';
import type { Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import type { AiArtifact, AiEngineConfig, AiMessage, AiMessageAttachment, AiSession, AiSystemContext } from '@/shared/contracts/atlas-agent/index';
import { formatFileSize } from '@/shared/utils/atlas/format-file-size.ts';
import { imageAttachments } from '@/shared/utils/atlas/image-attachment.ts';
import { parseArtifactsFromMessage } from '@/shared/utils/atlas/artifact-parser.ts';
import { executeAtlasAgentCommand } from '@/shared/api/atlas-agent/atlas-agent-service';
import { DEFAULT_STANDARD_AI_MODEL } from '@/shared/api/atlas-agent/ai-storage';
import { copilotApi } from '@/shared/api/copilot/copilot-api';
import { ttsByok } from '@/shared/api/voice/tts-byok';
import { selectRelevantMemories } from '@/shared/utils/atlas/atlas-memory-retrieval.ts';
import {
  getAiCreditsStatus,
  syncAiCreditsFromServer,
  type AiCreditsStatus,
} from '@/shared/api/atlas-agent/ai-credits-service';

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
  onOpenCredits,
  setCreditsStatus,
  setActiveArtifact,
  aiConfig,
  systemContext,
  generationMode = 'llm',
  selectedVoiceId = 'kokoro_af_heart',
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
  onOpenCredits: () => void;
  setCreditsStatus: Dispatch<SetStateAction<AiCreditsStatus>>;
  setActiveArtifact: Dispatch<SetStateAction<AiArtifact | null>>;
  aiConfig: AiEngineConfig;
  systemContext: AiSystemContext;
  generationMode?: 'llm' | 'tts';
  selectedVoiceId?: string;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  const { mutateAsync: turnApplicantAsync } = useMutation({
    mutationFn: (payload: Parameters<typeof copilotApi.turnApplicant>[0]) =>
      copilotApi.turnApplicant(payload),
  });
  const turnApplicant = (payload: Parameters<typeof copilotApi.turnApplicant>[0]) =>
    turnApplicantAsync(payload);

  const handleSendMessage = async (promptToSend?: string, baseMessages?: AiMessage[]) => {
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

    const isUsingCustomByok =
      generationMode === 'llm' &&
      selectedModel !== DEFAULT_STANDARD_AI_MODEL &&
      Boolean(aiConfig.apiKey?.trim());

    const currentCredits = getAiCreditsStatus();
    if (!currentCredits.canSend && !isUsingCustomByok) {
      onOpenCredits();
      toast.error(t('Kredit AI harian dan saldo Dew Anda habis. Isi saldo Dew, upgrade paket, atau pakai API key BYOK untuk melanjutkan.'));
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
    const filesToProcess = baseMessages ? [] : [...attachedFiles];
    if (!baseMessages) {
      setInputPrompt('');
      setAttachedFiles([]);
    }

    const imageFiles = filesToProcess.filter((file) => imageAttachments.isImageFile(file));
    const otherFiles = filesToProcess.filter((file) => !imageAttachments.isImageFile(file));

    if (otherFiles.length > 0) {
      const fileSummaries = await Promise.all(
        otherFiles.map(async (file) => {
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

    const attachments = (
      await Promise.all(
        imageFiles
          .slice(0, imageAttachments.maxPerMessage)
          .map((file) => imageAttachments.fromFile(file))
      )
    ).filter((attachment): attachment is AiMessageAttachment => attachment !== null);

    if (imageFiles.length > 0 && attachments.length === 0) {
      textToSend = `${textToSend ? textToSend + '\n' : ''}[${imageFiles.length} gambar dilampirkan tetapi tidak bisa diproses]`;
    }

    const userMessage: AiMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: textToSend,
      createdAt: new Date().toISOString(),
      attachments: attachments.length > 0 ? attachments : undefined,
    };

    const currentMsgs = baseMessages ?? targetSession.messages ?? [];
    const updatedMessages = [...currentMsgs, userMessage];
    onUpdateSessionMessages(targetSession.id, updatedMessages);

    try {
      if (generationMode === 'tts' && !baseMessages) {
        const byokAudio =
          selectedVoiceId === ttsByok.VOICE_ID
            ? await ttsByok.synthesize(textToSend).catch((error) => {
                toast.error(
                  error instanceof Error && error.message
                    ? error.message
                    : t('Gagal membuat suara dengan API key sendiri.'),
                );
                return null;
              })
            : null;

        if (byokAudio) {
          const assistantMessage: AiMessage = {
            id: `msg_${Date.now()}_a`,
            role: 'assistant',
            content: t('Audio TTS berhasil dibuat.'),
            createdAt: new Date().toISOString(),
            attachments: [
              {
                type: 'audio',
                name: 'atlas-tts.mp3',
                mimeType: byokAudio.mimeType,
                dataUrl: byokAudio.dataUrl,
              },
            ],
          };
          onUpdateSessionMessages(targetSession.id, [...updatedMessages, assistantMessage]);
          return;
        }

        const res = await turnApplicant({
          text: textToSend,
          sourceLang: 'id',
          targetLang: 'id',
          voiceId: selectedVoiceId || 'kokoro_af_heart',
          dubEnabled: true,
        });

        const attachments: AiMessageAttachment[] = [];
        if (res.audioBase64) {
          const mime = res.audioMimeType || 'audio/wav';
          attachments.push({
            type: 'audio',
            name: 'atlas-tts.wav',
            mimeType: mime,
            dataUrl: `data:${mime};base64,${res.audioBase64}`,
          });
        } else if (typeof window !== 'undefined' && window.speechSynthesis) {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(res.translatedText || textToSend);
          window.speechSynthesis.speak(utterance);
        }

        const assistantMessage: AiMessage = {
          id: `msg_${Date.now()}_a`,
          role: 'assistant',
          content: res.audioBase64
            ? t('Audio TTS berhasil dibuat.')
            : t('Suara diputar melalui TTS browser.'),
          createdAt: new Date().toISOString(),
          attachments: attachments.length > 0 ? attachments : undefined,
        };
        onUpdateSessionMessages(targetSession.id, [...updatedMessages, assistantMessage]);
        return;
      }

      const currentConfig = {
        ...aiConfig,
        model: selectedModel,
      };

      const contextWithMemories = {
        ...systemContext,
        memories: selectRelevantMemories(systemContext.memories ?? [], textToSend),
      };

      const response = await executeAtlasAgentCommand({
        messages: updatedMessages,
        context: contextWithMemories,
        config: currentConfig,
      });

      if (response.errorStatus === 402 || response.errorStatus === 403) {
        onOpenCredits();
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
