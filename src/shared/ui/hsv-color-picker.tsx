import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Pipette } from 'lucide-react';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import { DEFAULT_BRAND_ACCENT_HEX, hexToHsv, hsvToRgb, normalizeHex, rgbToHex } from '@/shared/utils/color';

export interface HsvColorPickerProps {
  color: string;
  onChange: (hex: string) => void;
  canvasHeightClass?: string;
  showSwatchPreview?: boolean;
  className?: string;
}

export function HsvColorPicker({
  color,
  onChange,
  canvasHeightClass = 'h-32',
  showSwatchPreview = false,
  className,
}: HsvColorPickerProps) {
  const { t } = useTranslation();
  const safeColor = normalizeHex(color) || DEFAULT_BRAND_ACCENT_HEX;
  const [prevColor, setPrevColor] = useState(safeColor);
  const [hsv, setHsv] = useState<[number, number, number]>(() => hexToHsv(safeColor));
  const [hexInput, setHexInput] = useState(safeColor);
  const satValRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);

  if (safeColor !== prevColor) {
    setPrevColor(safeColor);
    const [curR, curG, curB] = hsvToRgb(hsv[0], hsv[1], hsv[2]);
    if (rgbToHex(curR, curG, curB) !== safeColor) {
      setHsv(hexToHsv(safeColor));
    }
    setHexInput(safeColor);
  }

  const emitHsvChange = useCallback(
    (h: number, s: number, v: number) => {
      const [r, g, b] = hsvToRgb(h, s, v);
      const nextHex = rgbToHex(r, g, b);
      setPrevColor(nextHex);
      setHexInput(nextHex);
      onChange(nextHex);
    },
    [onChange],
  );

  const handleSatValMove = useCallback(
    (clientX: number, clientY: number) => {
      if (!satValRef.current) return;
      const rect = satValRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
      const s = x / rect.width;
      const v = 1 - y / rect.height;
      setHsv(([h]) => {
        emitHsvChange(h, s, v);
        return [h, s, v];
      });
    },
    [emitHsvChange],
  );

  useEffect(() => {
    const stopDrag = () => {
      isDraggingRef.current = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (isDraggingRef.current) {
        handleSatValMove(e.clientX, e.clientY);
      }
    };
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    window.addEventListener('pointermove', onPointerMove);
    return () => {
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [handleSatValMove]);

  const handleHueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const h = parseInt(e.target.value, 10);
    setHsv(([, s, v]) => {
      emitHsvChange(h, s, v);
      return [h, s, v];
    });
  };

  const commitHexInput = () => {
    const normalized = normalizeHex(hexInput);
    if (normalized) {
      setPrevColor(normalized);
      setHexInput(normalized);
      setHsv(hexToHsv(normalized));
      onChange(normalized);
    } else {
      setHexInput(safeColor);
    }
  };

  const handleEyedropper = async () => {
    if (typeof window !== 'undefined' && 'EyeDropper' in window) {
      try {
        const eyeDropper = new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex?: string }> } }).EyeDropper();
        const result = await eyeDropper.open();
        const picked = result?.sRGBHex ? normalizeHex(result.sRGBHex) : null;
        if (picked) {
          setPrevColor(picked);
          setHexInput(picked);
          setHsv(hexToHsv(picked));
          onChange(picked);
        }
      } catch {}
    }
  };

  const [pureR, pureG, pureB] = hsvToRgb(hsv[0], 1, 1);
  const pureHex = rgbToHex(pureR, pureG, pureB);

  return (
    <div className={cn('space-y-3 select-none', className)}>
      {/* 2D Saturation / Value Gradient Canvas */}
      <div
        ref={satValRef}
        onPointerDown={(e) => {
          isDraggingRef.current = true;
          handleSatValMove(e.clientX, e.clientY);
        }}
        className={cn(
          'relative w-full rounded-lg cursor-crosshair overflow-hidden border border-border/80 touch-none',
          canvasHeightClass,
        )}
        style={{
          backgroundColor: pureHex,
          backgroundImage:
            'linear-gradient(to right, #fff, transparent), linear-gradient(to top, #000, transparent)',
        }}
      >
        <div
          className="absolute size-3.5 rounded-full border-2 border-scrim-foreground shadow-md -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{
            left: `${hsv[1] * 100}%`,
            top: `${(1 - hsv[2]) * 100}%`,
            backgroundColor: safeColor,
          }}
        />
      </div>

      {/* Rainbow Hue Slider */}
      <input
        type="range"
        min={0}
        max={360}
        value={hsv[0]}
        onChange={handleHueChange}
        aria-label={t('Hue')}
        className="w-full h-3 rounded-full appearance-none cursor-pointer outline-none"
        style={{
          background:
            'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
        }}
      />

      {/* Hex Input & Eyedropper Row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          commitHexInput();
        }}
        className="flex items-center gap-2"
      >
        {showSwatchPreview && (
          <div
            className="size-8 rounded-lg border border-border shrink-0 shadow-xs"
            style={{ backgroundColor: safeColor }}
            aria-hidden="true"
          />
        )}
        <div className="relative flex-1 min-w-0">
          <input
            type="text"
            value={hexInput}
            onChange={(e) => setHexInput(e.target.value)}
            onBlur={commitHexInput}
            maxLength={7}
            className="w-full h-8 px-2.5 bg-muted/50 border border-border rounded-lg text-xs font-mono text-foreground uppercase focus:outline-none focus:border-primary"
          />
        </div>
        {typeof window !== 'undefined' && 'EyeDropper' in window && (
          <button
            type="button"
            onClick={handleEyedropper}
            title={t('Ambil Warna Layar')}
            className="size-8 rounded-lg bg-muted border border-border hover:border-primary text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <Pipette className="w-3.5 h-3.5" />
          </button>
        )}
      </form>
    </div>
  );
}
