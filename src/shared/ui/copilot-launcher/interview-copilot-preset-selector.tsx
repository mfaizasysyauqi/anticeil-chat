import React, { useState } from 'react';
import { Briefcase, Check, ChevronDown, Droplet, Languages, Layers, Lock, MessageSquare, Monitor, Plus, Radio, Sparkles, Users, Video } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import type { CopilotMode, CopilotTargetApp } from '@/shared/api/copilot/copilot-api';

const DESKTOP_DOWNLOAD_URL =
  (import.meta.env?.VITE_DESKTOP_DOWNLOAD_URL as string | undefined) || 'https://anticeil.com/downloads/Anticeil-Desktop-x64.exe';

interface InterviewCopilotPresetSelectorProps {
  selectedMode: CopilotMode;
  lockedMode?: CopilotMode;
  planTier: string;
  selectedTargetApp: CopilotTargetApp;
  isDesktopAvailable?: boolean;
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
    accentClass: 'bg-accent-teal/25 hover:bg-accent-teal/30',
    icon: Sparkles,
  },
  {
    mode: 'interview',
    titleKey: 'Interview',
    badgeKey: 'CV Copilot',
    costKey: '0.5 Dew / Min',
    descKey: 'Transkrip & terjemahan EN→ID + saran 2–3 poin jawaban CV (<400ms).',
    accentClass: 'bg-accent-cyan/25 hover:bg-accent-cyan/30',
    icon: Briefcase,
  },
  {
    mode: 'live_dub',
    titleKey: 'Live Dub',
    badgeKey: 'Voice Bridge',
    costKey: '1.0 Dew / Min',
    descKey: 'Bicara Indonesia → AI dubbing suara natural Inggris via Kokoro TTS.',
    accentClass: 'bg-sky-500/25 hover:bg-sky-500/30',
    icon: Languages,
  },
  {
    mode: 'full_assist',
    titleKey: 'Full Assist',
    badgeKey: 'Interview + Dub',
    costKey: '1.0 Dew / Min',
    descKey: 'Terjemahan pertanyaan + poin jawaban CV + dubbing suara Inggris real-time.',
    accentClass: 'bg-primary/30 hover:bg-primary/35',
    icon: Layers,
  },
];

const TARGET_APPS: Array<{
  id: CopilotTargetApp;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'colony_voice', labelKey: 'Anticeil', icon: Radio },
  { id: 'google_meet', labelKey: 'Google Meet', icon: Video },
  { id: 'zoom', labelKey: 'Zoom', icon: Monitor },
  { id: 'microsoft_teams', labelKey: 'MS Teams', icon: Users },
  { id: 'discord', labelKey: 'Discord', icon: MessageSquare },
];

export function InterviewCopilotPresetSelector({
  selectedMode,
  lockedMode,
  planTier,
  selectedTargetApp,
  isDesktopAvailable = false,
  warmupLeft,
  dewMins,
  isCompact,
  onSelectMode,
  onLaunch,
  onSelectTargetApp,
  onOpenTopup,
}: InterviewCopilotPresetSelectorProps) {
  const { t } = useTranslation();
  const [isDesktopPromptOpen, setIsDesktopPromptOpen] = useState(false);
  const cards = lockedMode ? PRESET_CARDS.filter((card) => card.mode === lockedMode) : PRESET_CARDS;
  const currentTarget = TARGET_APPS.find((item) => item.id === selectedTargetApp) || TARGET_APPS[0];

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
          {cards.map((card) => {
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
                  'text-left rounded-xl p-3 transition-all cursor-pointer flex flex-col gap-1.5 min-h-[84px]',
                  isSelected
                    ? `${card.accentClass} shadow-md`
                    : 'bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground'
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
        <div className="mb-2 text-2xs font-medium text-muted-foreground">
          {t('2. Target Aplikasi Audio / Meeting')}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg bg-muted/40 px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted/60"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <currentTarget.icon className="size-3.5 shrink-0" />
                <span className="truncate">{t(currentTarget.labelKey)}</span>
              </span>
              <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            {TARGET_APPS.map((appItem) => {
              const AppIcon = appItem.icon;
              const active = selectedTargetApp === appItem.id;
              const locked = !isDesktopAvailable && appItem.id !== 'colony_voice';
              return (
                <DropdownMenuItem
                  key={appItem.id}
                  onClick={() => {
                    if (locked) {
                      setIsDesktopPromptOpen(true);
                      return;
                    }
                    onSelectTargetApp(appItem.id);
                  }}
                  className="flex items-center gap-2 text-xs"
                >
                  <AppIcon className="size-3.5 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{t(appItem.labelKey)}</span>
                  {locked && <Lock className="size-3 shrink-0 text-muted-foreground" />}
                  {active && <Check className="size-3.5 shrink-0 text-primary" />}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ConfirmDialog
        open={isDesktopPromptOpen}
        onClose={() => setIsDesktopPromptOpen(false)}
        onConfirm={() => {
          window.open(DESKTOP_DOWNLOAD_URL, '_blank', 'noopener,noreferrer');
          setIsDesktopPromptOpen(false);
        }}
        title={t('Hanya tersedia di mode desktop')}
        description={t(
          'Target aplikasi ini butuh Virtual Mic yang hanya tersedia di aplikasi desktop Anticeil (Tauri). Unduh versi desktop untuk memakainya.',
        )}
        confirmLabel={t('Unduh versi desktop')}
        cancelLabel={t('Batal')}
      />
    </>
  );
}

function formatTimerShort(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
