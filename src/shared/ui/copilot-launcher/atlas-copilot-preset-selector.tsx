import React from 'react';
import { Briefcase, Droplet, Languages, Layers, MessageSquare, Monitor, Plus, Radio, Sparkles, Users, Video } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import type { CopilotMode, CopilotTargetApp } from '@/shared/api/copilot/copilot-api';

interface AtlasCopilotPresetSelectorProps {
  selectedMode: CopilotMode;
  planTier: string;
  selectedTargetApp: CopilotTargetApp;
  warmupLeft: number | null | undefined;
  dewMins: number;
  isCompact: boolean;
  onSelectMode: (mode: CopilotMode) => void;
  onLaunch: (mode: CopilotMode) => void;
  onSelectTargetApp: (app: CopilotTargetApp) => void;
  onOpenTopup: () => void;
}

const PRESET_CARDS: Array<{
  mode: CopilotMode;
  titleKey: string;
  badgeKey: string;
  costKey: string;
  descKey: string;
  accentClass: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    mode: 'warm_up',
    titleKey: 'Warm-up',
    badgeKey: 'Practice',
    costKey: '15m Free / Day',
    descKey: 'Latihan wawancara AI pakai Web Speech lokal. Tanpa potong Dew.',
    accentClass: 'border-accent-teal/40 bg-accent-teal/5 hover:border-accent-teal',
    icon: Sparkles,
  },
  {
    mode: 'interview',
    titleKey: 'Interview',
    badgeKey: 'CV Copilot',
    costKey: '0.5 Dew / Min',
    descKey: 'Transkrip & terjemahan EN→ID + saran 2–3 poin jawaban CV (<400ms).',
    accentClass: 'border-accent-cyan/40 bg-accent-cyan/5 hover:border-accent-cyan',
    icon: Briefcase,
  },
  {
    mode: 'live_dub',
    titleKey: 'Live Dub',
    badgeKey: 'Voice Bridge',
    costKey: '1.0 Dew / Min',
    descKey: 'Bicara Indonesia → AI dubbing suara natural Inggris via Kokoro TTS.',
    accentClass: 'border-sky-500/40 bg-sky-500/5 hover:border-sky-400',
    icon: Languages,
  },
  {
    mode: 'full_assist',
    titleKey: 'Full Assist',
    badgeKey: 'Interview + Dub',
    costKey: '1.0 Dew / Min',
    descKey: 'Terjemahan pertanyaan + poin jawaban CV + dubbing suara Inggris real-time.',
    accentClass: 'border-primary/50 bg-primary/10 hover:border-primary',
    icon: Layers,
  },
];

const TARGET_APPS: Array<{
  id: CopilotTargetApp;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'colony_voice', labelKey: 'Colony Voice', icon: Radio },
  { id: 'google_meet', labelKey: 'Google Meet', icon: Video },
  { id: 'zoom', labelKey: 'Zoom', icon: Monitor },
  { id: 'microsoft_teams', labelKey: 'MS Teams', icon: Users },
  { id: 'discord', labelKey: 'Discord', icon: MessageSquare },
];

export function AtlasCopilotPresetSelector({
  selectedMode,
  planTier,
  selectedTargetApp,
  warmupLeft,
  dewMins,
  isCompact,
  onSelectMode,
  onLaunch,
  onSelectTargetApp,
  onOpenTopup,
}: AtlasCopilotPresetSelectorProps) {
  const { t } = useTranslation();

  return (
    <>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-2">
          <div className="text-2xs font-bold label-caps text-muted-foreground">
            {t('1. Pilih Preset Mode (4 in 1)')}
          </div>
          <div className="flex items-center gap-1.5 ml-auto shrink-0">
            <div
              className="px-2 py-0.5 rounded-md bg-muted/60 border border-border text-2xs font-semibold flex items-center gap-1 text-accent-teal-text"
              title={t('Sisa kuota gratis Warm-up hari ini')}
            >
              <Sparkles className="size-3 shrink-0" />
              <span>
                {warmupLeft === null || warmupLeft === undefined ? t('Warm-up ∞') : formatTimerShort(warmupLeft)}
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenTopup}
              title={t('Saldo Dew Permanen (Klik untuk Top Up)')}
              className="px-2.5 py-0.5 rounded-md bg-currency-dew-paid/10 hover:bg-currency-dew-paid/20 border border-currency-dew-paid/40 text-2xs font-bold flex items-center gap-1 text-currency-dew-paid-text cursor-pointer transition-colors"
            >
              <Droplet className="size-3 shrink-0" />
              <span>{dewMins.toLocaleString()} Dew</span>
              <Plus className="size-3 ml-0.5" />
            </button>
          </div>
        </div>
        <div className={cn('grid gap-2.5', isCompact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2')}>
          {PRESET_CARDS.map((card) => {
            const Icon = card.icon;
            const isSelected = selectedMode === card.mode;
            const costText =
              card.mode === 'warm_up' && planTier !== 'free'
                ? t('Unlimited')
                : t(card.costKey);

            return (
              <button
                key={card.mode}
                type="button"
                onClick={() => onSelectMode(card.mode)}
                onDoubleClick={() => onLaunch(card.mode)}
                className={cn(
                  'text-left rounded-xl border p-3 transition-all cursor-pointer flex flex-col gap-1.5 min-h-[84px]',
                  isSelected
                    ? `${card.accentClass} ring-2 ring-accent-cyan/60 shadow-sm`
                    : 'border-border bg-muted/20 hover:bg-muted/40'
                )}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        'size-7 rounded-lg flex items-center justify-center shrink-0',
                        isSelected ? 'bg-accent-cyan/20 text-accent-cyan-text' : 'bg-muted text-muted-foreground'
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="font-bold text-xs sm:text-sm truncate">{t(card.titleKey)}</span>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-xss shrink-0 font-semibold',
                      card.mode === 'warm_up'
                        ? 'border-accent-teal/40 text-accent-teal-text'
                        : 'border-accent-cyan/30 text-accent-cyan-text'
                    )}
                  >
                    {costText}
                  </Badge>
                </div>
                <p className="text-2xs text-muted-foreground leading-snug">{t(card.descKey)}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-2xs font-bold label-caps text-muted-foreground mb-2">
          {t('2. Target Aplikasi Audio / Meeting')}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {TARGET_APPS.map((appItem) => {
            const AppIcon = appItem.icon;
            const active = selectedTargetApp === appItem.id;
            return (
              <button
                key={appItem.id}
                type="button"
                onClick={() => onSelectTargetApp(appItem.id)}
                className={cn(
                  'h-9 px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors',
                  active
                    ? 'bg-accent-cyan/15 border-accent-cyan text-accent-cyan-text'
                    : 'bg-muted/20 border-border text-muted-foreground hover:text-foreground hover:bg-muted/40'
                )}
              >
                <AppIcon className="size-3.5 shrink-0" />
                <span className="truncate">{t(appItem.labelKey)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

function formatTimerShort(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
