import { useEffect, useRef, useState } from 'react';
import type React from 'react';
import {
  Loader2,
  Mic,
  Send,
  Square,
} from 'lucide-react';
import { toast } from 'sonner';
import { AtlasByokDialog } from '@/shared/ui/atlas/atlas-byok-dialog.tsx';
import { useAtlasVoiceLibrary } from '@/shared/hooks/atlas/use-atlas-voice-library';
import { useAtlasVoicePreview } from '@/shared/hooks/atlas/use-atlas-voice-preview';
import { useTtsByokConfig } from '@/shared/hooks/use-tts-byok';
import { ttsByok } from '@/shared/api/voice/tts-byok';
import type { VoiceProfileDto } from '@/shared/contracts/copilot/index';
import { DEFAULT_FALLBACK_VOICES } from '@/shared/ui/copilot-launcher/interview-copilot-voice-utils';
import { useAudioCaptureRecorder } from '@/shared/hooks/use-audio-capture-recorder';
import { useMultilineTextareaLayout } from '@/shared/hooks/chat-input/use-multiline-textarea-layout.ts';
import { transcribeAudioWithActiveProvider } from '@/features/voice/data/services/whisper-service';
import {
  hasLiveSpeech,
  startLiveSpeech,
  type LiveSpeechSession,
} from '@/shared/api/voice/live-speech';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import type { AiEffortLevel, AiModelOption, AtlasProject } from '@/shared/contracts/atlas-agent/index';
import type { AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';
import { AtlasPromptPlusMenu } from '@/shared/ui/atlas/atlas-prompt-addons.tsx';
import { CommandDockAttachmentChips } from '@/shared/ui/atlas/command-dock/command-dock-attachment-chips';
import { CommandDockModelSelector } from '@/shared/ui/atlas/command-dock/command-dock-model-selector';
import { CommandDockEffortSelector } from '@/shared/ui/atlas/command-dock/command-dock-effort-selector';

import type { Translator } from './command-dock/types';

export function AtlasAgentCommandDock({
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
  onSelectModel,
  selectedEffort,
  onSelectEffort,
  generationMode = 'llm',
  onChangeGenerationMode,
  selectedVoiceId = 'kokoro_af_heart',
  onSelectVoice,
  isLoading,
  onSubmit,
  onFileSelect,
  onRemoveFile,
  fileInputRef,
  textareaRef,
  onOpenManageModal,
  onOpenCreditsDialog,
  onCreateProject,
  recentFiles,
  currentUser,
  requireAuth,
  horizontalPadding,
  t,
}: {
  inputPrompt: string;
  setInputPrompt: React.Dispatch<React.SetStateAction<string>>;
  attachedFiles: File[];
  activeProjectId: string | null;
  projects: AtlasProject[];
  setActiveProjectId: (id: string | null) => void;
  activeSkills: string[];
  setActiveSkills: React.Dispatch<React.SetStateAction<string[]>>;
  availableModels: AiModelOption[];
  selectedModel: string;
  onSelectModel: (modelId: string) => void;
  selectedEffort: AiEffortLevel;
  onSelectEffort: (effort: AiEffortLevel) => void;
  generationMode?: 'llm' | 'tts';
  onChangeGenerationMode?: (mode: 'llm' | 'tts') => void;
  selectedVoiceId?: string;
  onSelectVoice?: (voiceId: string) => void;
  isLoading: boolean;
  onSubmit: () => void;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveFile: (index: number) => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  onOpenManageModal?: (section: AtlasAddonsSection) => void;
  onOpenCreditsDialog: () => void;
  onCreateProject: () => void;
  recentFiles: Array<{ name: string; size?: number }>;
  currentUser: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  horizontalPadding?: string;
  t: Translator;
}) {
  const [byokOpen, setByokOpen] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isLiveListening, setIsLiveListening] = useState(false);
  const liveSessionRef = useRef<LiveSpeechSession | null>(null);
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const { ensureVoicePreview, prefetchVoicePreviews } = useAtlasVoicePreview();
  const { state: voiceState } = useAtlasVoiceLibrary();
  const byokConfig = useTtsByokConfig();
  const byokVoice: VoiceProfileDto | null = ttsByok.isConfigured(byokConfig)
    ? {
        id: ttsByok.VOICE_ID,
        name: ttsByok.activeVoiceLabel(byokConfig),
        provider: 'byok_tts',
        requiredTier: 'free',
        embeddingRef: ttsByok.VOICE_ID,
        ownerUserId: null,
        language: byokConfig.languageCode.slice(0, 2).toLowerCase(),
        description: t('Suara dari API key sendiri'),
        unlocked: true,
      }
    : null;
  const voices = [
    ...(byokVoice ? [byokVoice] : []),
    ...(voiceState?.voices && voiceState.voices.length > 0
      ? voiceState.voices
      : DEFAULT_FALLBACK_VOICES),
  ];
  const activeVoice =
    voices.find((v) => v.id === selectedVoiceId) ??
    voices.find((v) => v.provider !== 'byok_tts') ??
    voices[0];

  const micRecorder = useAudioCaptureRecorder({
    autoVad: false,
    onError: (msg) => toast.error(msg),
    onTooShort: () => toast.info(t('Rekaman terlalu singkat.')),
    onSegmentReady: async (blob) => {
      setIsTranscribing(true);
      try {
        const text = await transcribeAudioWithActiveProvider(blob, 'id');
        if (text.trim()) {
          setInputPrompt((prev) =>
            prev.trim() ? `${prev.trim()} ${text.trim()}` : text.trim(),
          );
        } else {
          toast.info(t('Tidak ada suara yang terdeteksi.'));
        }
      } catch (err) {
        toast.error(
          err instanceof Error && err.message
            ? err.message
            : t('Gagal menyalin audio ke teks.'),
        );
      } finally {
        setIsTranscribing(false);
      }
    },
  });

  const handleToggleMic = async () => {
    if (liveSessionRef.current) {
      await liveSessionRef.current.stop();
      liveSessionRef.current = null;
      setIsLiveListening(false);
      return;
    }

    if (micRecorder.isRecording) {
      micRecorder.stopRecording();
      return;
    }

    if (hasLiveSpeech()) {
      const session = await startLiveSpeech({
        lang: 'id-ID',
        onTranscript: (text, isFinal) => {
          if (!isFinal || !text.trim()) return;
          setInputPrompt((prev) => (prev.trim() ? `${prev.trim()} ${text.trim()}` : text.trim()));
        },
        onError: (message) => toast.error(message),
        onEnd: () => {
          liveSessionRef.current = null;
          setIsLiveListening(false);
        },
      });

      if (session) {
        liveSessionRef.current = session;
        setIsLiveListening(true);
        return;
      }
    }

    await micRecorder.startRecording('mic');
  };

  const isMicActive = isLiveListening || micRecorder.isRecording;

  useEffect(() => {
    return () => {
      liveSessionRef.current?.stop().catch(() => undefined);
      liveSessionRef.current = null;
    };
  }, []);

  const handlePreviewVoice = async (
    e: React.MouseEvent,
    voiceId: string,
    voiceLang?: string,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    setPreviewingVoiceId(voiceId);
    try {
      const lang = voiceLang || 'id';
      const dataUrl = await ensureVoicePreview(voiceId, lang);
      if (dataUrl) {
        const audio = new Audio(dataUrl);
        previewAudioRef.current = audio;
        audio.onended = () => setPreviewingVoiceId((cur) => (cur === voiceId ? null : cur));
        await audio.play();
      } else if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(
          lang.startsWith('en')
            ? 'Hello, this is a preview of my Atlas voice.'
            : 'Halo, ini adalah pratinjau suara Atlas.',
        );
        utt.onend = () => setPreviewingVoiceId((cur) => (cur === voiceId ? null : cur));
        window.speechSynthesis.speak(utt);
      } else {
        setPreviewingVoiceId(null);
      }
    } catch {
      toast.error(t('Gagal memutar pratinjau suara.'));
      setPreviewingVoiceId(null);
    }
  };

  const actionsRef = useRef<HTMLDivElement>(null);
  const isMultiline = useMultilineTextareaLayout({
    textareaRef,
    actionsRef,
    text: inputPrompt,
    fixTextareaHeight: () => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      if (!inputPrompt) {
        textarea.style.height = `${MIN_TEXTAREA_HEIGHT_PX}px`;
        textarea.style.overflowY = 'hidden';
        return;
      }
      textarea.style.height = 'auto';
      const scrollHeight = textarea.scrollHeight;
      if (scrollHeight > MAX_TEXTAREA_HEIGHT_PX) {
        textarea.style.height = `${MAX_TEXTAREA_HEIGHT_PX}px`;
        textarea.style.overflowY = 'auto';
      } else {
        textarea.style.height = `${Math.max(MIN_TEXTAREA_HEIGHT_PX, scrollHeight)}px`;
        textarea.style.overflowY = 'hidden';
      }
    },
  });

  return (
    <div
      className={cn(
        'sticky bottom-0 z-20 shrink-0 bg-background flex flex-col w-full',
        LAYOUT_PAGE_SPACING.INPUT_DOCK_PADDING,
        horizontalPadding || 'px-4 sm:px-6',
      )}
    >
      <div className="mx-auto w-full max-w-3xl flex flex-col gap-1.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          className="relative flex flex-col justify-center min-h-[52px] max-h-[50vh] rounded-xl bg-muted/70 dark:bg-card border border-border hover:border-foreground/30 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 px-3 py-1.5 transition-all shadow-xs w-full"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={onFileSelect}
          />

          <CommandDockAttachmentChips
            attachedFiles={attachedFiles}
            activeProjectId={activeProjectId}
            projects={projects}
            activeSkills={activeSkills}
            setActiveProjectId={setActiveProjectId}
            setActiveSkills={setActiveSkills}
            onRemoveFile={onRemoveFile}
            t={t}
          />

          <div className={cn('flex items-end gap-1.5 w-full', isMultiline && 'flex-wrap')}>
            <AtlasPromptPlusMenu
              onUploadFile={() => {
                if (!currentUser && requireAuth) {
                  requireAuth(
                    () => fileInputRef.current?.click(),
                    t('Unggah Dokumen'),
                    t('Masuk ke Anticeil untuk menganalisis file dan dokumen.'),
                  );
                  return;
                }
                fileInputRef.current?.click();
              }}
              projects={projects}
              activeProjectId={activeProjectId}
              onSelectProject={setActiveProjectId}
              onOpenCreateProject={onCreateProject}
              onOpenManageModal={onOpenManageModal}
              onOpenCreditsDialog={onOpenCreditsDialog}
              recentFiles={recentFiles}
              onPickRecentFile={(fileName) => {
                setInputPrompt((prev) => (prev ? `${prev} [Berkas: ${fileName}]` : `Analisis berkas ${fileName}: `));
                textareaRef.current?.focus();
              }}
            />

            <textarea
              ref={textareaRef}
              value={inputPrompt}
              onChange={(e) => setInputPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  onSubmit();
                }
              }}
              placeholder={t("Tanya atau perintahkan Atlas (contoh: 'buatkan kalkulator', 'buka whiteboard', 'kirim DM')...")}
              className={cn(
                "resize-none border-0 bg-transparent py-2 px-2 text-xs leading-5 focus:outline-hidden placeholder:text-muted-foreground/60 transition-colors custom-scrollbar",
                isMultiline ? "order-first basis-full" : "flex-1",
                !inputPrompt
                  ? "h-[36px] min-h-[36px] max-h-[36px] overflow-hidden whitespace-nowrap text-ellipsis placeholder:truncate placeholder:whitespace-nowrap placeholder:overflow-hidden placeholder:text-ellipsis"
                  : "min-h-[36px] max-h-[156px] whitespace-pre-wrap break-words"
              )}
              rows={1}
            />

            <div
              ref={actionsRef}
              className={cn(
                'flex items-center gap-1.5 shrink-0 pr-0.5 mb-0.5',
                isMultiline && 'ml-auto',
              )}
            >
              {generationMode === 'llm' && (
                <CommandDockEffortSelector
                  selectedEffort={selectedEffort}
                  onSelectEffort={onSelectEffort}
                  t={t}
                />
              )}

              <CommandDockModelSelector
                generationMode={generationMode}
                onChangeGenerationMode={onChangeGenerationMode}
                voices={voices}
                activeVoice={activeVoice}
                selectedVoiceId={selectedVoiceId}
                onSelectVoice={onSelectVoice}
                previewingVoiceId={previewingVoiceId}
                onPreviewVoice={handlePreviewVoice}
                prefetchVoicePreviews={prefetchVoicePreviews}
                availableModels={availableModels}
                selectedModel={selectedModel}
                onSelectModel={onSelectModel}
                onOpenCreditsDialog={onOpenCreditsDialog}
                onOpenManageModal={onOpenManageModal}
                onRequestByok={() => setByokOpen(true)}
                t={t}
              />

              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={isLoading || isTranscribing}
                onClick={() => {
                  handleToggleMic().catch(() => undefined);
                }}
                className={cn(
                  'size-8 rounded-full cursor-pointer shrink-0 transition-colors',
                  isMicActive
                    ? 'bg-destructive/15 text-destructive hover:bg-destructive/25'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent/60',
                )}
                title={
                  isMicActive ? t('Hentikan Rekam Suara') : t('Rekam Suara ke Teks')
                }
                aria-label={
                  isMicActive ? t('Hentikan Rekam Suara') : t('Rekam Suara ke Teks')
                }
              >
                {isTranscribing ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : isMicActive ? (
                  <Square className="size-3.5 fill-current" />
                ) : (
                  <Mic className="size-4" />
                )}
              </Button>

              <Button
                type="submit"
                size="icon"
                disabled={(!inputPrompt.trim() && attachedFiles.length === 0) || isLoading}
                className="size-8 bg-primary text-primary-foreground hover:opacity-90 rounded-full cursor-pointer shrink-0 disabled:opacity-40 shadow-xs"
                title={t('Kirim Perintah')}
              >
                {isLoading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
      <AtlasByokDialog open={byokOpen} onOpenChange={setByokOpen} />
    </div>
  );
}

const MIN_TEXTAREA_HEIGHT_PX = 36;
const MAX_TEXTAREA_HEIGHT_PX = 156;
