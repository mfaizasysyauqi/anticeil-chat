import type React from 'react';
import {
  AudioLines,
  Check,
  ChevronDown,
  KeyRound,
  Loader2,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/shared/ui/dropdown-menu';
import { cn } from '@/shared/utils/index';
import type { AiEffortLevel, AiModelOption } from '@/shared/contracts/atlas-agent/index';
import type { AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';
import {
  AI_EFFORT_OPTIONS,
  DEFAULT_STANDARD_AI_MODEL,
  getEffortDisplayName,
  getModelDisplayName,
} from '@/shared/api/atlas-agent/ai-model-catalog';
import type { VoiceProfileDto } from '@/shared/contracts/copilot/index';
import type { Translator } from './types';

interface CommandDockModelSelectorProps {
  generationMode: 'llm' | 'tts';
  onChangeGenerationMode?: (mode: 'llm' | 'tts') => void;
  voices: VoiceProfileDto[];
  activeVoice?: VoiceProfileDto;
  selectedVoiceId: string;
  onSelectVoice?: (voiceId: string) => void;
  previewingVoiceId: string | null;
  onPreviewVoice: (e: React.MouseEvent, voiceId: string, voiceLang?: string) => void;
  prefetchVoicePreviews: (
    voices: Array<{ id: string; language?: string; unlocked?: boolean; provider?: string }>,
  ) => void;
  availableModels: AiModelOption[];
  selectedModel: string;
  onSelectModel: (modelId: string) => void;
  selectedEffort: AiEffortLevel;
  onSelectEffort: (effort: AiEffortLevel) => void;
  onOpenCreditsDialog: () => void;
  onOpenManageModal?: (section: AtlasAddonsSection) => void;
  onRequestByok: () => void;
  t: Translator;
}

export function CommandDockModelSelector({
  generationMode,
  onChangeGenerationMode,
  voices,
  activeVoice,
  selectedVoiceId,
  onSelectVoice,
  previewingVoiceId,
  onPreviewVoice,
  prefetchVoicePreviews,
  availableModels,
  selectedModel,
  onSelectModel,
  selectedEffort,
  onSelectEffort,
  onOpenCreditsDialog,
  onOpenManageModal,
  onRequestByok,
  t,
}: CommandDockModelSelectorProps) {
  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open && generationMode === 'tts') prefetchVoicePreviews(voices);
      }}
    >
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1 px-2 sm:px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-accent/60 rounded-full border border-border/60 transition-colors cursor-pointer select-none"
          title={generationMode === 'tts' ? t('Pilih Suara TTS') : t('Atur Usaha & Model AI')}
        >
          {generationMode === 'tts' && <AudioLines className="size-3.5 text-primary shrink-0" />}
          <span className="max-w-[70px] sm:max-w-[150px] truncate text-2xs sm:text-xs">
            {generationMode === 'tts'
              ? activeVoice?.name || t('Suara TTS')
              : selectedModel === DEFAULT_STANDARD_AI_MODEL
                ? getEffortDisplayName(selectedEffort)
                : getModelDisplayName(selectedModel)}
          </span>
          <ChevronDown className="size-3.5 opacity-70 shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        side="top"
        sideOffset={8}
        className="w-72 p-1.5 max-h-80 overflow-y-auto"
      >
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-muted/60 mb-1.5">
          {(['llm', 'tts'] as const).map((mode) => {
            const active = generationMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  onChangeGenerationMode?.(mode);
                }}
                className={cn(
                  'px-2 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer uppercase',
                  active
                    ? 'bg-background text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {mode}
              </button>
            );
          })}
        </div>

        {generationMode === 'tts' ? (
          <>
            <DropdownMenuLabel className="text-2xs font-semibold text-muted-foreground label-caps px-2 py-1">
              {t('Suara TTS')} ({voices.length})
            </DropdownMenuLabel>
            {voices.map((voice) => {
              const isSelected = voice.id === (activeVoice?.id ?? selectedVoiceId);
              const isPreviewing = previewingVoiceId === voice.id;
              return (
                <DropdownMenuItem
                  key={voice.id}
                  disabled={!voice.unlocked}
                  onClick={() => onSelectVoice?.(voice.id)}
                  className="group flex items-center gap-2 p-2 rounded-lg cursor-pointer"
                >
                  <div className="flex-1 min-w-0">
                    <span
                      className={cn(
                        'text-xs font-semibold truncate block',
                        isSelected
                          ? 'text-primary group-data-[highlighted]:text-accent-foreground'
                          : 'text-foreground group-data-[highlighted]:text-accent-foreground',
                      )}
                    >
                      {voice.name}
                    </span>
                    <p className="text-xss text-muted-foreground group-data-[highlighted]:text-accent-foreground/85 truncate">
                      {(voice.language || 'id').toUpperCase()} ·{' '}
                      {voice.description || t('Suara Atlas')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      onPreviewVoice(e, voice.id, voice.language);
                    }}
                    className="p-1.5 rounded-md text-muted-foreground hover:text-foreground group-data-[highlighted]:text-accent-foreground hover:bg-background/20 cursor-pointer shrink-0"
                    title={t('Pratinjau Suara')}
                    aria-label={t('Pratinjau Suara')}
                  >
                    {isPreviewing ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Volume2 className="size-3.5" />
                    )}
                  </button>
                  {isSelected && (
                    <Check className="size-4 text-primary group-data-[highlighted]:text-accent-foreground shrink-0" />
                  )}
                </DropdownMenuItem>
              );
            })}
            {onOpenManageModal && (
              <>
                <DropdownMenuSeparator className="my-1" />
                <DropdownMenuItem
                  onClick={() => onOpenManageModal('voice')}
                  className="flex items-center gap-2 p-2 rounded-lg cursor-pointer text-xs text-muted-foreground hover:text-foreground"
                >
                  <AudioLines className="size-3.5 shrink-0" />
                  <span>{t('Kelola Suara Atlas')}</span>
                </DropdownMenuItem>
              </>
            )}
          </>
        ) : (
          <>
            <DropdownMenuLabel className="text-2xs font-semibold text-muted-foreground label-caps px-2 py-1">
              {t('Tingkat Usaha')}
            </DropdownMenuLabel>
            {AI_EFFORT_OPTIONS.map((effort) => {
              const isSelected = effort.id === selectedEffort;
              return (
                <DropdownMenuItem
                  key={effort.id}
                  onClick={() => onSelectEffort(effort.id)}
                  className="group flex items-start gap-2 p-2 rounded-lg cursor-pointer"
                >
                  <div className="flex-1 min-w-0">
                    <span
                      className={cn(
                        'text-xs font-semibold truncate block',
                        isSelected
                          ? 'text-primary group-data-[highlighted]:text-accent-foreground'
                          : 'text-foreground group-data-[highlighted]:text-accent-foreground',
                      )}
                    >
                      {effort.name}
                    </span>
                    <p className="text-xss text-muted-foreground group-data-[highlighted]:text-accent-foreground/85 line-clamp-1 mt-0.5">
                      {effort.desc}
                    </p>
                  </div>
                  {isSelected && (
                    <Check className="size-4 text-primary group-data-[highlighted]:text-accent-foreground shrink-0 mt-0.5" />
                  )}
                </DropdownMenuItem>
              );
            })}
            {availableModels.length > 1 && (
              <>
                <DropdownMenuSeparator className="my-1" />
                <DropdownMenuLabel className="text-2xs font-semibold text-muted-foreground label-caps px-2 py-1">
                  {t('Model')} ({availableModels.length})
                </DropdownMenuLabel>
                {availableModels.map((model) => {
                  const isSelected = model.id === selectedModel;
                  return (
                    <DropdownMenuItem
                      key={model.id}
                      onClick={() => onSelectModel(model.id)}
                      className="group flex items-start gap-2 p-2 rounded-lg cursor-pointer"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              'text-xs font-semibold truncate',
                              isSelected
                                ? 'text-primary group-data-[highlighted]:text-accent-foreground'
                                : 'text-foreground group-data-[highlighted]:text-accent-foreground',
                            )}
                          >
                            {model.name}
                          </span>
                        </div>
                        <p className="text-xss text-muted-foreground group-data-[highlighted]:text-accent-foreground/85 line-clamp-1 mt-0.5">
                          {model.desc}
                        </p>
                      </div>
                      {isSelected && (
                        <Check className="size-4 text-primary group-data-[highlighted]:text-accent-foreground shrink-0 mt-0.5" />
                      )}
                    </DropdownMenuItem>
                  );
                })}
              </>
            )}
            <DropdownMenuSeparator className="my-1" />
            <DropdownMenuItem
              onClick={onOpenCreditsDialog}
              className="flex items-center gap-2 p-2 rounded-lg cursor-pointer text-xs text-muted-foreground hover:text-foreground"
            >
              <Sparkles className="size-3.5 shrink-0" />
              <span>{t('Lihat Kredit AI')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={onRequestByok}
              className="flex items-center gap-2 p-2 rounded-lg cursor-pointer text-xs text-muted-foreground hover:text-foreground"
            >
              <KeyRound className="size-3.5 shrink-0" />
              <span>{t('API Key Sendiri (BYOK)')}</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
