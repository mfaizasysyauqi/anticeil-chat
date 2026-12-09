import React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { HsvColorPicker } from '@/components/ui/hsv-color-picker';

interface ProfileThemeColorPickerProps {
  color: string;
  onChange: (color: string) => void;
  onClose: () => void;
  title?: string;
}

const PRESET_SWATCHES = [
  '#27272a', // Zinc Dark
  '#ffffff', // White
  '#4338ca', // Indigo
  '#0f766e', // Teal
  '#15803d', // Green
];

export function ProfileThemeColorPicker({
  color,
  onChange,
  onClose,
  title,
}: ProfileThemeColorPickerProps) {
  const { t } = useTranslation();

  return (
    <div className="w-64 p-3 bg-card border border-border rounded-xl shadow-2xl space-y-3 z-50 text-foreground select-none animate-in fade-in zoom-in-95 duration-150">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-foreground">
          {title || t('Pilih Warna Tema')}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground transition-colors p-0.5 cursor-pointer rounded-md hover:bg-muted"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Shared HSV Color Picker */}
      <HsvColorPicker color={color} onChange={onChange} />

      {/* 5 Preset Swatches */}
      <div className="flex items-center justify-between pt-1 border-t border-border/60">
        {PRESET_SWATCHES.map((swatch) => (
          <button
            key={swatch}
            type="button"
            onClick={() => onChange(swatch)}
            className={cn(
              'size-7 rounded-md border border-border transition-transform hover:scale-110 cursor-pointer',
              color.toLowerCase() === swatch.toLowerCase() &&
                'ring-2 ring-primary ring-offset-1 ring-offset-background',
            )}
            style={{ backgroundColor: swatch }}
          />
        ))}
      </div>
    </div>
  );
}
