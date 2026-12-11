import { Play } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type { AccessibilitySettings } from '@/features/user-settings/data/datasources/user-settings-api';

export interface AccessibilityAudioSectionProps {
  ttsRate: number;
  setTtsRate: (v: number) => void;
  previewTtsSpeech: () => void;
  showImageDescriptions: boolean;
  setShowImageDescriptions: (v: boolean) => void;
  useLegacyChatInput: boolean;
  setUseLegacyChatInput: (v: boolean) => void;
  persistAccessibility: (partial: Partial<AccessibilitySettings>) => void;
  persistAccessibilityDebounced: (partial: Partial<AccessibilitySettings>) => void;
}

export function AccessibilityAudioSection({
  ttsRate,
  setTtsRate,
  previewTtsSpeech,
  showImageDescriptions,
  setShowImageDescriptions,
  useLegacyChatInput,
  setUseLegacyChatInput,
  persistAccessibility,
  persistAccessibilityDebounced,
}: AccessibilityAudioSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="accessibility-audio-screen-reader" className="scroll-mt-[230px] space-y-6 pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">{t('Audio & Screen Reader')}</h2>
      </div>

      {/* Text-to-Speech rate slider */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-foreground">{t('Text-to-Speech rate')}</span>
          <span className="text-2xs text-success-text font-mono font-bold">x{ttsRate.toFixed(1)}</span>
        </div>
        <div className="text-2xs text-muted-foreground">
          {t('Control the speed at which text is read aloud when using Speak Message or other text to speech features.')}
        </div>
        <div className="pt-2">
          <input
            type="range"
            min="0.5"
            max="2.0"
            step="0.1"
            value={ttsRate}
            onChange={(e) => {
              const val = Number(e.target.value);
              setTtsRate(val);
              persistAccessibilityDebounced({ ttsRate: val });
            }}
            className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
          />
          <div className="flex justify-between text-xss text-muted-foreground font-mono mt-1">
            <span>{t('Slower')}</span>
            <span className="text-success-text font-bold">x1.0</span>
            <span>{t('Faster')}</span>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={previewTtsSpeech}
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold px-4 h-8 rounded-md flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{t('Preview')}</span>
        </Button>
      </div>

      {/* Image descriptions & legacy chat input */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center justify-between py-2 border-b border-border/50">
          <div>
            <div className="text-xs font-semibold text-foreground">{t('Show image descriptions')}</div>
            <div className="text-2xs text-muted-foreground mt-0.5">
              {t('Image descriptions are used to describe images for screen readers.')}
            </div>
          </div>
          <Switch
            checked={showImageDescriptions}
            onCheckedChange={(val) => {
              setShowImageDescriptions(val);
              persistAccessibility({ showImageDescriptions: val });
            }}
          />
        </div>

        <div className="flex items-center justify-between py-2 border-b border-border/50">
          <div>
            <div className="text-xs font-semibold text-foreground">{t('Use the legacy chat input')}</div>
            <div className="text-2xs text-muted-foreground mt-0.5">
              {t('Disables most chat features but may work better with screen readers.')}
            </div>
          </div>
          <Switch
            checked={useLegacyChatInput}
            onCheckedChange={(val) => {
              setUseLegacyChatInput(val);
              persistAccessibility({ useLegacyChatInput: val });
            }}
          />
        </div>
      </div>
    </div>
  );
}
