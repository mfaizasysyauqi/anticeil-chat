import { X, Settings, SlidersHorizontal, Gauge, Subtitles, ChevronRight, ChevronLeft, Check } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import {
  SPEED_OPTIONS,
  QUALITY_OPTIONS,
  CAPTION_OPTIONS,
} from '@/features/voice/presentation/components/activities/youtube-player-stage-options';

interface YouTubePlayerSettingsDialogProps {
  activeSettingsTab: 'main' | 'quality' | 'speed' | 'captions';
  setActiveSettingsTab: (tab: 'main' | 'quality' | 'speed' | 'captions') => void;
  setIsSettingsOpen: (open: boolean) => void;
  currentQuality: string;
  currentSpeed: number;
  currentCaption: string;
  currentQualityLabel: string;
  currentSpeedLabel: string;
  currentCaptionLabel: string;
  getQualityLabel: (opt?: (typeof QUALITY_OPTIONS)[number]) => string;
  getSpeedLabel: (opt?: (typeof SPEED_OPTIONS)[number]) => string;
  handleSelectQuality: (val: string) => void;
  handleSelectSpeed: (val: number) => void;
  handleSelectCaption: (val: string) => void;
}

export function YouTubePlayerSettingsDialog({
  activeSettingsTab,
  setActiveSettingsTab,
  setIsSettingsOpen,
  currentQuality,
  currentSpeed,
  currentCaption,
  currentQualityLabel,
  currentSpeedLabel,
  currentCaptionLabel,
  getQualityLabel,
  getSpeedLabel,
  handleSelectQuality,
  handleSelectSpeed,
  handleSelectCaption,
}: YouTubePlayerSettingsDialogProps) {
  const { t } = useTranslation();

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center p-3 animate-in fade-in duration-150">
      <div
        className="absolute inset-0 bg-scrim/60 backdrop-blur-xs"
        onClick={() => {
          setIsSettingsOpen(false);
          setActiveSettingsTab('main');
        }}
      />

      <div className="relative w-72 sm:w-80 rounded-2xl bg-popover/95 backdrop-blur-2xl border border-border shadow-2xl p-3 z-50 text-popover-foreground select-none overflow-hidden animate-in zoom-in-95 duration-150">
        {activeSettingsTab === 'main' && (
          <div className="space-y-1 overflow-hidden">
            <div className="flex items-center justify-between pb-2 mb-1 border-b border-border/60">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Settings className="w-3.5 h-3.5 text-primary" />
                {t('Pengaturan Pemutar')}
              </span>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveSettingsTab('quality')}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-accent transition-colors cursor-pointer group text-left"
            >
              <div className="flex items-center gap-3">
                <SlidersHorizontal className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                <span className="text-xs font-medium text-foreground">{t('Kualitas')}</span>
              </div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <span>{currentQualityLabel}</span>
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/70" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveSettingsTab('speed')}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-accent transition-colors cursor-pointer group text-left"
            >
              <div className="flex items-center gap-3">
                <Gauge className="w-4 h-4 text-muted-foreground group-hover:text-warning-text transition-colors shrink-0" />
                <span className="text-xs font-medium text-foreground">{t('Kecepatan')}</span>
              </div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <span>{currentSpeedLabel}</span>
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/70" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveSettingsTab('captions')}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-accent transition-colors cursor-pointer group text-left"
            >
              <div className="flex items-center gap-3">
                <Subtitles className="w-4 h-4 text-muted-foreground group-hover:text-success-text transition-colors shrink-0" />
                <span className="text-xs font-medium text-foreground">{t('Teks')}</span>
              </div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <span>{currentCaptionLabel}</span>
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/70" />
              </div>
            </button>
          </div>
        )}

        {activeSettingsTab === 'quality' && (
          <div>
            <div className="flex items-center gap-2 pb-2 mb-2 border-b border-border/60">
              <button
                type="button"
                onClick={() => setActiveSettingsTab('main')}
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-foreground">{t('Kualitas Video')}</span>
            </div>

            <div className="max-h-52 overflow-y-auto custom-scrollbar space-y-1 pr-1">
              {QUALITY_OPTIONS.map((q) => (
                <button
                  key={q.value}
                  type="button"
                  onClick={() => handleSelectQuality(q.value)}
                  className={cn(
                    'w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-left cursor-pointer transition-colors',
                    currentQuality === q.value
                      ? 'bg-primary/20 text-primary font-bold'
                      : 'text-foreground/80 hover:bg-accent hover:text-accent-foreground',
                  )}
                >
                  <span>{getQualityLabel(q)}</span>
                  {currentQuality === q.value && <Check className="w-4 h-4 text-primary" />}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeSettingsTab === 'speed' && (
          <div>
            <div className="flex items-center gap-2 pb-2 mb-2 border-b border-border/60">
              <button
                type="button"
                onClick={() => setActiveSettingsTab('main')}
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-foreground">{t('Kecepatan Pemutaran')}</span>
            </div>

            <div className="max-h-52 overflow-y-auto custom-scrollbar space-y-1 pr-1">
              {SPEED_OPTIONS.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => handleSelectSpeed(s.value)}
                  className={cn(
                    'w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-left cursor-pointer transition-colors',
                    currentSpeed === s.value
                      ? 'bg-warning/20 text-warning-text font-bold'
                      : 'text-foreground/80 hover:bg-accent hover:text-accent-foreground',
                  )}
                >
                  <span>{getSpeedLabel(s)}</span>
                  {currentSpeed === s.value && <Check className="w-4 h-4 text-warning-text" />}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeSettingsTab === 'captions' && (
          <div>
            <div className="flex items-center gap-2 pb-2 mb-2 border-b border-border/60">
              <button
                type="button"
                onClick={() => setActiveSettingsTab('main')}
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-foreground">{t('Teks (Subtitel)')}</span>
            </div>

            <div className="space-y-1 overflow-hidden">
              {CAPTION_OPTIONS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => handleSelectCaption(c.value)}
                  className={cn(
                    'w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-left cursor-pointer transition-colors',
                    currentCaption === c.value
                      ? 'bg-success/20 text-success-text font-bold'
                      : 'text-foreground/80 hover:bg-accent hover:text-accent-foreground',
                  )}
                >
                  <span>{t(c.label)}</span>
                  {currentCaption === c.value && <Check className="w-4 h-4 text-success-text" />}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
