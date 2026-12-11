import { Languages, Check, Lock } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import {
  SUPPORTED_TRANSLATE_LANGUAGES,
  type SupportedTranslateLang,
} from '@/features/chat/services/translation-service';
import { Button } from '@/shared/ui/button';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';

export type ChannelTranslationState = {
  enabled: boolean;
  canAutoTranslate: boolean;
  targetLang: SupportedTranslateLang;
  isColonyScope: boolean;
  colonyBoostTier: number;
  onToggleAutoTranslate: () => void;
  onChangeTargetLang: (lang: SupportedTranslateLang) => void;
};

export function ChannelTranslateMenu({
  translationState,
  t,
}: {
  translationState?: ChannelTranslationState;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  if (!translationState) return null;
  return (
    <DropdownMenu>
      <Tooltip delayDuration={150}>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                'h-8 px-2 gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0',
                translationState.enabled
                  ? 'text-primary bg-primary/15 hover:bg-primary/20'
                  : 'text-foreground/70 hover:text-foreground hover:bg-accent/60',
              )}
              aria-label={t('Terjemahan Otomatis')}
            >
              <Languages className="w-4 h-4 shrink-0" />
              <span className="hidden lg:inline text-2xs font-bold">
                {translationState.enabled
                  ? `Auto ${translationState.targetLang.toUpperCase()}`
                  : translationState.targetLang.toUpperCase()}
              </span>
              {!translationState.canAutoTranslate && (
                <Lock className="w-3 h-3 opacity-70 shrink-0" />
              )}
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
          {translationState.enabled
            ? t('Auto-Translate Aktif ({{lang}})', { lang: translationState.targetLang.toUpperCase() })
            : translationState.isColonyScope
              ? t('Auto-Translate Colony (Colony Boost Lv.1+)')
              : t('Auto-Translate DM (Pollen / Nectar / Royal)')}
        </TooltipContent>
      </Tooltip>

      <DropdownMenuContent align="end" className="w-60 p-1.5">
        <div className="px-2 py-1.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground">
              {t('Terjemahan Chat')}
            </span>
            <span className="text-xss font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
              {translationState.targetLang.toUpperCase()}
            </span>
          </div>
          <p className="text-2xs text-muted-foreground leading-snug">
            {translationState.isColonyScope
              ? translationState.colonyBoostTier >= 1
                ? t('Colony Boost aktif: semua anggota mendapat Auto-Translate.')
                : t('Butuh Colony Boost Lv.1 (2+ Boost) untuk Auto-Translate penuh.')
              : translationState.canAutoTranslate
                ? t('Paket Anda mendukung Auto-Translate penuh di DM & Group DM.')
                : t('Upgrade ke Pollen, Nectar, atau Royal untuk Auto-Translate DM.')}
          </p>
        </div>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={translationState.onToggleAutoTranslate}
          className="flex items-center justify-between text-xs font-semibold cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Languages className="w-3.5 h-3.5 text-primary" />
            <span>
              {translationState.enabled
                ? t('Matikan Auto-Translate')
                : t('Aktifkan Auto-Translate')}
            </span>
          </span>
          {!translationState.canAutoTranslate && (
            <Lock className="w-3.5 h-3.5 text-warning-text" />
          )}
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <div className="px-2 py-1 text-xss font-semibold uppercase tracking-wider text-muted-foreground">
          {t('Bahasa Target')}
        </div>
        <div className="max-h-44 overflow-y-auto">
          {SUPPORTED_TRANSLATE_LANGUAGES.map((lang) => (
            <DropdownMenuItem
              key={lang.code}
              onClick={() => translationState.onChangeTargetLang(lang.code)}
              className="flex items-center justify-between text-xs cursor-pointer"
            >
              <span>
                {lang.label} <span className="text-muted-foreground">({lang.shortLabel})</span>
              </span>
              {translationState.targetLang === lang.code && (
                <Check className="w-3.5 h-3.5 text-primary" />
              )}
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
