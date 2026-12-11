import { ChevronDown, Volume2 } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { useTranslation } from '@/core/i18n';
import type { CopilotEntitlementStateDto, VoiceProfileDto } from '@/features/copilot/data/datasources/copilot-api';

interface AtlasCopilotVoiceSelectorProps {
  state: CopilotEntitlementStateDto | null;
  planTier: string;
  selectedVoice: VoiceProfileDto;
  selectedVoiceMeta: { gender: 'female' | 'male'; accent: string };
  isVoiceDialogOpen: boolean;
  onOpenVoiceDialog: () => void;
}

export function AtlasCopilotVoiceSelector({
  state,
  planTier,
  selectedVoice,
  selectedVoiceMeta,
  isVoiceDialogOpen,
  onOpenVoiceDialog,
}: AtlasCopilotVoiceSelectorProps) {
  const { t } = useTranslation();

  return (
    <div className="rounded-xl border border-border bg-muted/20 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Volume2 className="w-3.5 h-3.5 text-accent-cyan-text" />
          {t('Suara Output Kokoro-82M TTS')}
        </span>
        <span className="text-xss text-muted-foreground">
          {planTier === 'royal'
            ? t('{{used}}/2 Custom Clone aktif', { used: state?.customCloneUsedSlots || 0 })
            : t('Gratis 1 suara cewe & 1 cowo')}
        </span>
      </div>

      <button
        type="button"
        onClick={onOpenVoiceDialog}
        aria-haspopup="dialog"
        aria-expanded={isVoiceDialogOpen}
        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border border-border bg-background/70 hover:bg-muted/50 hover:border-accent-cyan/50 transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="size-8 rounded-lg bg-accent-cyan/10 border border-accent-cyan/30 flex items-center justify-center text-accent-cyan-text shrink-0">
            <Volume2 className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-semibold text-foreground truncate">
                {selectedVoice.name}
              </span>
              <Badge variant="outline" className="text-[9px] uppercase shrink-0">
                {selectedVoice.provider === 'custom_clone'
                  ? 'Clone'
                  : selectedVoice.requiredTier}
              </Badge>
            </div>
            <p className="text-2xs text-muted-foreground truncate mt-0.5">
              {selectedVoiceMeta.gender === 'male' ? t('Suara Cowo') : t('Suara Cewe')} •{' '}
              {selectedVoiceMeta.accent}
              {selectedVoice.description ? ` · ${selectedVoice.description}` : ''}
            </p>
          </div>
        </div>
        <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
      </button>
    </div>
  );
}
