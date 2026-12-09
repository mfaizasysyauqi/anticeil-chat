import React from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';

/**
 * Context provided by TwoPaneSettingsDialog so any nested tab or dialog body
 * can render <FloatingSaveBar /> and have it automatically dock at the bottom
 * of the detail pane on mobile/tablet (< lg) and float Discord-style on desktop (>= lg).
 */
export const TwoPaneSaveBarPortalContext =
  React.createContext<HTMLDivElement | null>(null);

export interface FloatingSaveBarProps {
  /** Whether the save bar is visible. Defaults to true. */
  open?: boolean;
  /** Desktop / wider-screen warning message. */
  message?: string;
  /** Compact mobile warning message (defaults to shorter Indonesian text). */
  shortMessage?: string;
  /** Optional icon shown before the message. */
  icon?: React.ReactNode;
  /** Reset / Cancel handler. Button is hidden if omitted. */
  onReset?: () => void;
  /** Label for the reset/cancel button. Defaults to "Reset". */
  resetLabel?: string;
  /** Save handler. */
  onSave: () => void;
  /** Label for the save button. Defaults to "Simpan Perubahan". */
  saveLabel?: string;
  /** Label shown while saving. Defaults to "Menyimpan...". */
  savingLabel?: string;
  /** Disables actions and displays savingLabel. */
  isSaving?: boolean;
  /** Disables the save button even when not saving. */
  saveDisabled?: boolean;
  /** Visual variant for the save button. */
  saveVariant?: 'default' | 'teal' | 'emerald';
  /** Optional extra classes for the bar container. */
  className?: string;
  /** Optional extra classes for the save button. */
  saveButtonClassName?: string;
  /** Disable auto-portaling into TwoPaneSettingsDialog's footer slot. */
  disablePortal?: boolean;
}

export function FloatingSaveBar({
  open = true,
  message,
  shortMessage,
  icon,
  onReset,
  resetLabel,
  onSave,
  saveLabel,
  savingLabel,
  isSaving = false,
  saveDisabled = false,
  saveVariant = 'default',
  className,
  saveButtonClassName,
  disablePortal = false,
}: FloatingSaveBarProps) {
  const { t } = useTranslation();
  const portalTarget = React.useContext(TwoPaneSaveBarPortalContext);

  if (!open) return null;

  const resolvedMessage =
    message ?? t('Perhatian — Anda memiliki perubahan yang belum disimpan!');
  const resolvedShortMessage =
    shortMessage ?? t('Perubahan belum disimpan!');
  const resolvedResetLabel = resetLabel ?? t('Reset');
  const resolvedSaveLabel = saveLabel ?? t('Simpan Perubahan');
  const resolvedSavingLabel = savingLabel ?? t('Menyimpan...');

  const variantClasses =
    saveVariant === 'emerald'
      ? 'bg-success-solid hover:bg-success-solid/90 text-success-foreground'
      : saveVariant === 'teal'
        ? ''
        : 'bg-primary hover:bg-primary/90 text-primary-foreground';

  const bar = (
    <div
      role="region"
      aria-label={t('Simpan perubahan')}
      className={cn(
        // Mobile & Tablet (< lg): Docked non-overlapping footer bar
        'shrink-0 w-full border-t border-border/60 bg-card/95 backdrop-blur-md px-3.5 py-2.5 flex items-center justify-between gap-2.5 z-30',
        // Desktop (>= lg): Discord-style centered floating pill bar
        'lg:absolute lg:bottom-4 lg:left-1/2 lg:-translate-x-1/2 lg:z-40 lg:w-auto lg:min-w-[460px] lg:max-w-[min(92%,640px)] lg:rounded-xl lg:border lg:border-border/80 lg:px-4 lg:py-2.5 lg:shadow-2xl lg:animate-in lg:fade-in lg:slide-in-from-bottom-3 lg:duration-200',
        className,
      )}
    >
      <div className="flex items-center gap-2 text-xs font-semibold text-foreground min-w-0">
        {icon ?? <AlertTriangle className="w-4 h-4 text-warning-text shrink-0" />}
        <span className="hidden sm:inline truncate">{resolvedMessage}</span>
        <span className="sm:hidden truncate">{resolvedShortMessage}</span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {onReset && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onReset}
            disabled={isSaving}
            className="text-xs font-semibold text-muted-foreground hover:text-foreground h-8 px-3 cursor-pointer"
          >
            {resolvedResetLabel}
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant={saveVariant === 'teal' ? 'teal' : 'default'}
          onClick={onSave}
          disabled={isSaving || saveDisabled}
          className={cn(
            'text-xs font-bold h-8 px-4 rounded-lg shadow-xs cursor-pointer transition-all',
            variantClasses,
            saveButtonClassName,
          )}
        >
          {isSaving ? resolvedSavingLabel : resolvedSaveLabel}
        </Button>
      </div>
    </div>
  );

  if (!disablePortal && portalTarget) {
    return createPortal(bar, portalTarget);
  }

  return bar;
}
