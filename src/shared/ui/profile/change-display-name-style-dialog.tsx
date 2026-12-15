import { useState, useEffect } from 'react';
import {
  Eye,
  Pipette,
  Dices,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { SplitPaneDialog, SplitPaneInlinePreview } from '@/shared/ui/split-pane-dialog';
import { ProfileCardPreview } from '@/shared/ui/profile-card-preview';
import { PROFILE_CARD_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import {
  FONT_OPTIONS,
  EFFECT_OPTIONS,
  COLOR_SWATCHES,
  parseDisplayNameStyle,
  serializeDisplayNameStyle,
  type DisplayNameStyleConfig,
} from '@/shared/utils/display-name-styles';

export interface ChangeDisplayNameStyleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUserName: string;
  avatarUrl?: string | null;
  bannerColor?: string;
  bannerUrl?: string | null;
  initialStyle?: string;
  avatarDecoration?: string;
  profileEffect?: string;
  profileFrame?: string;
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
  avatarDecoration,
  profileEffect,
  profileFrame,
  onApply,
}: ChangeDisplayNameStyleDialogProps) {
  const { t } = useTranslation();

  const [config, setConfig] = useState<DisplayNameStyleConfig>(() =>
    parseDisplayNameStyle(initialStyle)
  );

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

  const previewStyle = serializeDisplayNameStyle(config);

  const previewContent = (
    <ProfileCardPreview
      displayName={currentUserName}
      displayNameStyle={previewStyle}
      avatarUrl={avatarUrl}
      avatarDecoration={avatarDecoration}
      bannerColor={bannerColor}
      bannerUrl={bannerUrl}
      profileEffect={profileEffect}
      profileFrame={profileFrame}
    />
  );

  const footerActions = (
    <div className="w-full flex items-center justify-between">
      <Button
        type="button"
        variant="ghost"
        onClick={handleSurpriseMe}
        className="text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-muted flex items-center gap-1.5 cursor-pointer h-8"
      >
        <Dices className="size-4 text-warning-text animate-spin-slow" />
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
      previewWidth={PROFILE_CARD_LAYOUT.PREVIEW_PANE_WIDTH_PX}
      preview={previewContent}
      footerActions={footerActions}
    >
      {/* 1. Choose Font */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold label-caps text-muted-foreground">
          <span>{t('Choose Font')}</span>
          <Eye className="size-3.5 text-muted-foreground" />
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

      <SplitPaneInlinePreview previewWidth={PROFILE_CARD_LAYOUT.PREVIEW_PANE_WIDTH_PX}>
        {previewContent}
      </SplitPaneInlinePreview>

      {/* 2. Choose Effect */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold label-caps text-muted-foreground">
          <span>{t('Choose Effect')}</span>
          <Eye className="size-3.5 text-muted-foreground" />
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
        <div className="flex items-center gap-1.5 text-xs font-bold label-caps text-muted-foreground">
          <span>{t('Choose Color')}</span>
          <Eye className="size-3.5 text-muted-foreground" />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {'EyeDropper' in window && (
            <button
              type="button"
              onClick={handleEyedropper}
              title={t('Ambil Warna Layar')}
              className="size-7 rounded-lg bg-card border border-border/80 hover:border-primary text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors"
            >
              <Pipette className="size-3.5" />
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

      <p className="text-xss text-muted-foreground leading-tight">
        {t(
          'Note: Display name colors and effects will not appear in colonies. Styles may also look different across Anticeil and light/dark mode.'
        )}
      </p>
    </SplitPaneDialog>
  );
}
