import { useState, useEffect } from 'react';
import {
  Eye,
  Sun,
  Moon,
  Pipette,
  Dices,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { SplitPaneDialog } from '@/shared/ui/split-pane-dialog';
import {
  FONT_OPTIONS,
  EFFECT_OPTIONS,
  COLOR_SWATCHES,
  parseDisplayNameStyle,
  serializeDisplayNameStyle,
  getDisplayNameInlineStyles,
  type DisplayNameStyleConfig,
} from '@/features/profile/data/display-name-styles';

export interface ChangeDisplayNameStyleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUserName: string;
  avatarUrl?: string | null;
  bannerColor?: string;
  bannerUrl?: string | null;
  initialStyle?: string;
  onApply: (styleString: string) => void;
}

export function ChangeDisplayNameStyleDialog({
  open,
  onOpenChange,
  currentUserName,
  avatarUrl,
  bannerColor = 'var(--profile-default-banner)',
  bannerUrl,
  initialStyle,
  onApply,
}: ChangeDisplayNameStyleDialogProps) {
  const { t } = useTranslation();

  const [config, setConfig] = useState<DisplayNameStyleConfig>(() =>
    parseDisplayNameStyle(initialStyle)
  );
  const [previewTheme, setPreviewTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    if (open) {
      setConfig(parseDisplayNameStyle(initialStyle));
    }
  }, [open, initialStyle]);

  const handleSurpriseMe = () => {
    const randomFont = FONT_OPTIONS[Math.floor(Math.random() * FONT_OPTIONS.length)];
    const randomEffect = EFFECT_OPTIONS[Math.floor(Math.random() * EFFECT_OPTIONS.length)];
    const randomColor = COLOR_SWATCHES[Math.floor(Math.random() * COLOR_SWATCHES.length)];

    setConfig({
      fontId: randomFont.id,
      effectId: randomEffect.id,
      color: randomColor,
    });
  };

  const handleEyedropper = async () => {
    if ('EyeDropper' in window) {
      try {
        const eyeDropper = new (window as any).EyeDropper();
        const result = await eyeDropper.open();
        if (result?.sRGBHex) {
          setConfig((prev) => ({ ...prev, color: result.sRGBHex }));
        }
      } catch {}
    }
  };

  const handleApply = () => {
    onApply(serializeDisplayNameStyle(config));
    onOpenChange(false);
  };

  const inlineStyles = getDisplayNameInlineStyles(config);

  const previewContent = (
    <div className="flex flex-col justify-between h-full space-y-4">
      <div
        className={cn(
          'p-3.5 rounded-xl border transition-colors space-y-3.5',
          previewTheme === 'dark'
            ? 'bg-background/90 border-border text-foreground'
            : 'bg-swatch-light border-border text-qr-fg'
        )}
      >
        {/* Profile Card Mini Preview */}
        <div className="rounded-xl overflow-hidden border border-border/70 bg-card shadow-md">
          <div
            className="h-18 bg-cover bg-center relative"
            style={{
              backgroundColor: bannerColor,
              backgroundImage: bannerUrl ? `url(${bannerUrl})` : undefined,
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-scrim/80 via-transparent to-transparent" />
          </div>
          <div className="px-3.5 pb-3 -mt-7 relative z-10 flex items-end gap-2.5">
            <div className="size-14 rounded-full border-2 border-background bg-muted overflow-hidden shrink-0 shadow-md">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" className="size-full object-cover" />
              ) : (
                <div className="size-full flex items-center justify-center font-bold text-sm text-foreground">
                  {currentUserName.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1 pb-0.5">
              <div
                className="text-base font-black truncate leading-tight tracking-tight"
                style={inlineStyles}
              >
                {currentUserName}
              </div>
              <div className="text-2xs text-muted-foreground font-mono">
                @{currentUserName.toLowerCase().replace(/\s+/g, '')}
              </div>
            </div>
          </div>
        </div>

        {/* Simulated Chat Message Bubbles */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-start gap-2.5">
            <div className="size-8 rounded-full bg-muted overflow-hidden shrink-0">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" className="size-full object-cover" />
              ) : (
                <div className="size-full flex items-center justify-center text-xss font-bold text-foreground">
                  {currentUserName.slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span
                  className="text-xs font-bold truncate leading-none"
                  style={inlineStyles}
                >
                  {currentUserName}
                </span>
                <span className="text-[9px] text-muted-foreground font-mono">10:49</span>
              </div>
              <p className="text-2xs text-muted-foreground mt-0.5 leading-snug">
                {t('does anyone read this?')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pl-10.5">
            <span
              className="text-xs font-bold truncate"
              style={inlineStyles}
            >
              {currentUserName}
            </span>
          </div>
        </div>
      </div>

      {/* Note & Theme Toggle */}
      <div className="flex items-center justify-between text-2xs text-muted-foreground pt-1">
        <p className="max-w-[80%] leading-tight text-xss">
          {t(
            'Note: Display name colors and effects will not appear in colonies. Styles may also look different across Anticeil and light/dark mode.'
          )}
        </p>
        <button
          type="button"
          onClick={() => setPreviewTheme(previewTheme === 'dark' ? 'light' : 'dark')}
          className="p-1.5 rounded-lg border border-border/80 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          title={t('Toggle Light/Dark Preview')}
        >
          {previewTheme === 'dark' ? (
            <Sun className="w-3.5 h-3.5 text-warning-text" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-foreground" />
          )}
        </button>
      </div>
    </div>
  );

  const footerActions = (
    <div className="w-full flex items-center justify-between">
      <Button
        type="button"
        variant="ghost"
        onClick={handleSurpriseMe}
        className="text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-muted flex items-center gap-1.5 cursor-pointer h-8"
      >
        <Dices className="w-4 h-4 text-warning-text animate-spin-slow" />
        <span>{t('Surprise Me')}</span>
      </Button>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="px-4 py-2 rounded-lg font-semibold text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
        >
          {t('Cancel')}
        </button>
        <Button
          type="button"
          onClick={handleApply}
          className="h-8 px-5 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-all"
        >
          {t('Apply')}
        </Button>
      </div>
    </div>
  );

  return (
    <SplitPaneDialog
      open={open}
      onClose={() => onOpenChange(false)}
      title={t('Change Display Name Style')}
      size="3xl"
      previewWidth="wide"
      preview={previewContent}
      footerActions={footerActions}
    >
      {/* 1. Choose Font */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <span>{t('Choose Font')}</span>
          <Eye className="w-3.5 h-3.5 text-muted-foreground" />
        </div>

        {/* 4x3 Font Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {FONT_OPTIONS.map((f) => {
            const isSelected = config.fontId === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setConfig((prev) => ({ ...prev, fontId: f.id }))}
                className={cn(
                  'h-13 rounded-xl border flex items-center justify-center transition-all cursor-pointer bg-card',
                  isSelected
                    ? 'border-primary ring-2 ring-primary/40 bg-primary/10 shadow-xs'
                    : 'border-border/70 hover:border-border text-foreground'
                )}
                title={f.name}
              >
                <span
                  className="text-lg select-none"
                  style={{ fontFamily: f.fontFamily }}
                >
                  {f.sample}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Choose Effect */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <span>{t('Choose Effect')}</span>
          <Eye className="w-3.5 h-3.5 text-muted-foreground" />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {EFFECT_OPTIONS.map((eff) => {
            const isSelected = config.effectId === eff.id;
            return (
              <button
                key={eff.id}
                type="button"
                onClick={() => setConfig((prev) => ({ ...prev, effectId: eff.id }))}
                className={cn(
                  'py-2 px-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer bg-card text-center',
                  isSelected
                    ? 'border-primary text-primary bg-primary/10 ring-1 ring-primary shadow-xs'
                    : 'border-border/70 hover:border-border text-muted-foreground hover:text-foreground'
                )}
              >
                {t(eff.label)}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Choose Color */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <span>{t('Choose Color')}</span>
          <Eye className="w-3.5 h-3.5 text-muted-foreground" />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {'EyeDropper' in window && (
            <button
              type="button"
              onClick={handleEyedropper}
              title={t('Ambil Warna Layar')}
              className="size-7 rounded-lg bg-card border border-border/80 hover:border-primary text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors"
            >
              <Pipette className="w-3.5 h-3.5" />
            </button>
          )}

          {COLOR_SWATCHES.map((swatch) => {
            const isSelected = config.color.toLowerCase() === swatch.toLowerCase();
            return (
              <button
                key={swatch}
                type="button"
                onClick={() => setConfig((prev) => ({ ...prev, color: swatch }))}
                className={cn(
                  'size-7 rounded-lg border border-border transition-transform cursor-pointer',
                  isSelected
                    ? 'ring-2 ring-primary scale-110 shadow-xs'
                    : 'hover:scale-105'
                )}
                style={{ backgroundColor: swatch }}
              />
            );
          })}
        </div>
      </div>
    </SplitPaneDialog>
  );
}
