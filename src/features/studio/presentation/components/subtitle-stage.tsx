import { useCallback, useRef } from 'react';
import { useTranslation } from '@/core/i18n';
import { cn } from '@/shared/utils';
import {
  SAMPLE_WORDS,
  getActiveWordColor,
  getStylePreview,
} from './subtitle-style-presets';

export const SUBTITLE_SAFE_TOP = 8;
export const SUBTITLE_SAFE_BOTTOM = 78;
export const UI_AREA_BOTTOM_PERCENT = 17;
export const UI_AREA_TOP_PERCENT = 8;

const FRAME_HEIGHT: Record<string, string> = {
  '9:16': 'h-44 sm:h-56 md:h-64 lg:h-72',
  '16:9': 'h-24 sm:h-32 md:h-36 lg:h-40',
  '1:1': 'h-32 sm:h-40 md:h-48 lg:h-56',
  '4:5': 'h-36 sm:h-44 md:h-52 lg:h-60',
};

function aspectRatio(aspect: string): number {
  const [width, height] = aspect.split(':').map(Number);
  if (!width || !height) return 9 / 16;
  return width / height;
}

export function clampSubtitlePosition(value: number): number {
  return Math.round(Math.min(SUBTITLE_SAFE_BOTTOM, Math.max(SUBTITLE_SAFE_TOP, value)));
}

export interface SubtitleStageProps {
  aspect: string;
  yPercent: number;
  onChange?: (value: number) => void;
  style: string;
  fontFamily: string;
  fontScale: string;
  fontWeight: string;
  fontStyle: string;
  maxWords: string;
  highlight: boolean;
  align?: 'left' | 'center' | 'right';
  animation?: string;
  showUiAreas?: boolean;
  stageHeightClass?: string;
  className?: string;
}

export function SubtitleStage({
  aspect,
  yPercent,
  onChange,
  style,
  fontFamily,
  fontScale,
  fontWeight,
  fontStyle,
  maxWords,
  highlight,
  align = 'center',
  animation = 'none',
  showUiAreas = true,
  stageHeightClass,
  className,
}: SubtitleStageProps) {
  const { t } = useTranslation();
  const frameRef = useRef<HTMLDivElement>(null);
  const interactive = typeof onChange === 'function';

  const preset = getStylePreview(style);
  const activeColor = getActiveWordColor(style);
  const limit = Number(maxWords);
  const words = limit > 0 ? SAMPLE_WORDS.slice(0, Math.max(1, limit)) : SAMPLE_WORDS;
  const scale = Math.min(2, Math.max(0.5, Number(fontScale) || 1));
  const ratio = aspectRatio(aspect);
  const position = clampSubtitlePosition(yPercent);
  const animationClass =
    animation === 'fade'
      ? 'animate-in fade-in duration-500'
      : animation === 'slide'
        ? 'animate-in fade-in slide-in-from-bottom-2 duration-300'
        : animation === 'pop'
          ? 'animate-in fade-in zoom-in-75 duration-300'
          : '';

  const updateFromEvent = useCallback(
    (clientY: number) => {
      if (!onChange) return;
      const rect = frameRef.current?.getBoundingClientRect();
      if (!rect || rect.height === 0) return;
      onChange(clampSubtitlePosition(((clientY - rect.top) / rect.height) * 100));
    },
    [onChange]
  );

  return (
    <div className={cn('space-y-1.5', className)}>
      <div
        className={cn(
          'flex w-full items-center justify-center overflow-hidden rounded-xl border border-border/60 bg-black/30 p-2',
          stageHeightClass ?? FRAME_HEIGHT[aspect] ?? 'h-44',
        )}
      >
        <div
          ref={frameRef}
          role={interactive ? 'slider' : undefined}
          tabIndex={interactive ? 0 : undefined}
          aria-label={interactive ? t('Posisi teks subtitle') : undefined}
          aria-valuemin={interactive ? SUBTITLE_SAFE_TOP : undefined}
          aria-valuemax={interactive ? SUBTITLE_SAFE_BOTTOM : undefined}
          aria-valuenow={interactive ? position : undefined}
          className={cn(
            'relative max-h-full max-w-full overflow-hidden rounded-lg bg-gradient-to-b from-zinc-800 via-zinc-900 to-black',
            interactive && 'cursor-ns-resize touch-none select-none',
            stageHeightClass && 'h-full',
          )}
          style={{
            aspectRatio: String(ratio),
            ...(stageHeightClass || ratio < 1 ? { height: '100%' } : { width: '100%' }),
            containerType: 'inline-size',
          }}
          onPointerDown={
            interactive
              ? (event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  updateFromEvent(event.clientY);
                }
              : undefined
          }
          onPointerMove={
            interactive
              ? (event) => {
                  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                    updateFromEvent(event.clientY);
                  }
                }
              : undefined
          }
          onKeyDown={
            interactive
              ? (event) => {
                  if (event.key === 'ArrowUp') onChange(clampSubtitlePosition(position - 2));
                  if (event.key === 'ArrowDown') onChange(clampSubtitlePosition(position + 2));
                }
              : undefined
          }
        >
          {showUiAreas && (
            <>
              <div
                className="pointer-events-none absolute inset-x-0 top-0 border-b border-dashed border-white/15 bg-black/25"
                style={{ height: `${UI_AREA_TOP_PERCENT}%` }}
              >
                <span className="absolute inset-x-0 top-0.5 text-center text-[8px] uppercase tracking-wide text-white/40">
                  {t('area UI')}
                </span>
              </div>
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-dashed border-white/20 bg-black/30"
                style={{ height: `${UI_AREA_BOTTOM_PERCENT}%` }}
              >
                <span className="absolute inset-x-0 top-1 text-center text-[8px] uppercase tracking-wide text-white/40">
                  {t('area UI')}
                </span>
              </div>
            </>
          )}

          <div
            className={cn(
              'pointer-events-none absolute inset-x-[8%] flex',
              align === 'left'
                ? 'justify-start text-left'
                : align === 'right'
                  ? 'justify-end text-right'
                  : 'justify-center text-center'
            )}
            style={{ top: `${position}%`, transform: 'translateY(-50%)' }}
          >
            <span
              className={cn(
                'flex max-w-full flex-wrap items-center gap-x-1 leading-tight [overflow-wrap:anywhere]',
                align === 'left'
                  ? 'justify-start'
                  : align === 'right'
                    ? 'justify-end'
                    : 'justify-center',
                animationClass,
                preset.className
              )}
              style={{
                ...preset.style,
                fontFamily,
                fontWeight: fontWeight === 'bold' ? 700 : undefined,
                fontStyle: fontStyle === 'italic' ? 'italic' : undefined,
                fontSize: `calc(${5.5 * scale}cqw)`,
              }}
            >
              {words.map((word, index) => (
                <span
                  key={`${word}-${index}`}
                  style={highlight && index === 1 ? { color: activeColor } : undefined}
                >
                  {word}
                </span>
              ))}
            </span>
          </div>
        </div>
      </div>

      {interactive ? (
        <div className="flex items-baseline justify-between gap-2 text-3xs text-muted-foreground">
          <span>{t('Geser teks di frame untuk mengatur posisinya.')}</span>
          <span className="shrink-0 font-mono tabular-nums">
            {position}% · {aspect}
          </span>
        </div>
      ) : (
        <p className="text-3xs text-muted-foreground">
          {t('Pratinjau subtitle · {{aspect}} · posisi {{position}}%', {
            aspect,
            position,
          })}
        </p>
      )}
    </div>
  );
}
