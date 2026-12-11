import { useState } from 'react';
import { Dices, Moon, Plus, RotateCcw, Sun, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { HsvColorPicker } from '@/shared/ui/hsv-color-picker';
import { DEFAULT_BRAND_ACCENT_HEX, normalizeHex } from '@/shared/utils/color';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import {
  buildCustomGradient,
  type CustomColorThemeConfig,
  generateHarmoniousStopHex,
  MAX_CUSTOM_THEME_COLORS,
} from '@/features/user-settings/utils/color-theme-definitions';

export interface CustomThemeEditorProps {
  config: CustomColorThemeConfig;
  onChange: (next: CustomColorThemeConfig) => void;
  onSurpriseMe: () => void;
  onReset: () => void;
}

export function CustomThemeEditor({
  config,
  onChange,
  onSurpriseMe,
  onReset,
}: CustomThemeEditorProps) {
  const { t } = useTranslation();
  const [activeIndex, setActiveIndex] = useState(0);

  const safeIndex = Math.min(activeIndex, Math.max(0, config.colors.length - 1));
  const activeColor = config.colors[safeIndex] || DEFAULT_BRAND_ACCENT_HEX;

  const handleStopColorChange = (hex: string) => {
    const normalized = normalizeHex(hex);
    if (!normalized) return;
    const nextColors = [...config.colors];
    nextColors[safeIndex] = normalized;
    onChange({ ...config, colors: nextColors });
  };

  const handleAddColor = () => {
    if (config.colors.length >= MAX_CUSTOM_THEME_COLORS) return;
    const nextStop = generateHarmoniousStopHex(activeColor);
    const nextColors = [...config.colors, nextStop];
    onChange({ ...config, colors: nextColors });
    setActiveIndex(nextColors.length - 1);
  };

  const handleRemoveColor = (index: number) => {
    if (config.colors.length <= 1) return;
    const nextColors = config.colors.filter((_, idx) => idx !== index);
    onChange({ ...config, colors: nextColors });
    setActiveIndex((prev) => Math.max(0, Math.min(prev, nextColors.length - 1)));
  };

  return (
    <div className="space-y-5">
      {/* 1. Appearance (Dark / Light) Segmented Toggle */}
      <div className="space-y-2">
        <div className="text-xs font-bold text-sidebar-foreground">{t('Appearance')}</div>
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-sidebar-border bg-muted/40 p-1">
          {(
            [
              { id: 'dark', label: t('Dark'), Icon: Moon },
              { id: 'light', label: t('Light'), Icon: Sun },
            ] as const
          ).map(({ id, label, Icon }) => {
            const isActive = config.appearance === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChange({ ...config, appearance: id })}
                aria-label={label}
                aria-pressed={isActive}
                title={label}
                className={cn(
                  'h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer',
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-foreground border border-primary/50 shadow-xs'
                    : 'text-muted-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent/40 border border-transparent',
                )}
              >
                <Icon className="size-4" />
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Colors Picker + Multi-Stop Gradient Controls */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-sidebar-foreground">{t('Colors')}</span>
          {config.colors.length > 1 && (
            <span
              className="h-3 w-16 rounded-full border border-sidebar-border shrink-0"
              style={{ background: buildCustomGradient(config.colors) }}
              aria-hidden="true"
            />
          )}
        </div>

        {/* Interactive 2D Gradient Box + Hue Slider + Hex Input */}
        <HsvColorPicker
          color={activeColor}
          onChange={handleStopColorChange}
          canvasHeightClass="h-40"
          showSwatchPreview
        />

        {/* Added Color Stops Strip (shown when 2+ colors exist) */}
        {config.colors.length > 1 && (
          <div className="flex items-center gap-2 flex-wrap pt-0.5">
            {config.colors.map((stopHex, idx) => {
              const isStopActive = idx === safeIndex;
              return (
                <div key={`${idx}-${stopHex}`} className="relative group">
                  <button
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    title={stopHex.toUpperCase()}
                    className={cn(
                      'size-7 rounded-lg border-2 transition-all cursor-pointer shadow-xs',
                      isStopActive
                        ? 'border-primary ring-2 ring-primary/40 scale-105'
                        : 'border-border/70 hover:border-foreground/50',
                    )}
                    style={{ backgroundColor: stopHex }}
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveColor(idx);
                    }}
                    title={t('Remove')}
                    aria-label={t('Remove')}
                    className="absolute -top-1.5 -right-1.5 size-4 rounded-full bg-card border border-border text-muted-foreground hover:text-destructive flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer shadow-xs"
                  >
                    <X className="size-2.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* + Add Color Button */}
        <Button
          type="button"
          variant="outline"
          onClick={handleAddColor}
          disabled={config.colors.length >= MAX_CUSTOM_THEME_COLORS}
          className="w-full h-9 rounded-xl border-sidebar-border bg-card/40 hover:bg-sidebar-accent text-xs font-semibold gap-1.5 cursor-pointer"
        >
          <Plus className="size-3.5" />
          <span>{t('Add Color')}</span>
          {config.colors.length > 1 && (
            <span className="text-xss text-muted-foreground font-mono">
              ({config.colors.length}/{MAX_CUSTOM_THEME_COLORS})
            </span>
          )}
        </Button>
      </div>

      {/* 3. Controls (Color Intensity Slider) */}
      <div className="space-y-2.5 pt-1 border-t border-sidebar-border/60">
        <div className="text-xs font-bold text-sidebar-foreground pt-2">{t('Controls')}</div>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-muted-foreground">{t('Color Intensity')}</span>
            <span className="font-mono font-semibold text-sidebar-foreground tabular-nums">
              {config.intensity}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={config.intensity}
            onChange={(e) => onChange({ ...config, intensity: Number(e.target.value) })}
            aria-label={t('Color Intensity')}
            className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-primary bg-muted"
          />
        </div>
      </div>

      {/* 4. Surprise Me! & Reset Actions */}
      <div className="space-y-2 pt-1">
        <Button
          type="button"
          variant="secondary"
          onClick={onSurpriseMe}
          className="w-full h-9 rounded-xl text-xs font-semibold gap-2 cursor-pointer"
        >
          <Dices className="size-4" />
          <span>{t('Surprise Me!')}</span>
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={onReset}
          className="w-full h-9 rounded-xl text-xs font-semibold border border-sidebar-border/70 text-sidebar-foreground hover:bg-sidebar-accent gap-2 cursor-pointer"
        >
          <RotateCcw className="size-3.5" />
          <span>{t('Reset')}</span>
        </Button>
      </div>
    </div>
  );
}
