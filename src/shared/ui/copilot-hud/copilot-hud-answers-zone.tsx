import { useState } from 'react';
import { Check, ChevronDown, Copy } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { cn } from '@/shared/utils';
import type { CopilotMode } from '@/shared/api/copilot/copilot-api';
import type { CopilotTurnEntry } from './copilot-hud-types';

interface CopilotHudAnswersZoneProps {
  effectiveMode: CopilotMode;
  latestQuestion: CopilotTurnEntry | null;
  setIsCvExpandedManual: (value: boolean | null) => void;
  showCvZone: boolean;
  answerLanguage: 'id' | 'en';
  onToggleAnswerLanguage: () => void;
}

export function CopilotHudAnswersZone({
  effectiveMode,
  latestQuestion,
  setIsCvExpandedManual,
  showCvZone,
  answerLanguage,
  onToggleAnswerLanguage,
}: CopilotHudAnswersZoneProps) {
  const { t } = useTranslation();
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const handleCopyBullet = (text: string, idx: number) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1400);
  };

  const toggleCollapsed = () => setIsCvExpandedManual(!showCvZone);
  const bullets = latestQuestion?.bullets ?? [];

  return (
    <div className="overflow-hidden rounded-xl border border-border/60">
      <div className="flex items-center justify-between gap-2 px-3 py-1.5">
        <button
          type="button"
          onClick={toggleCollapsed}
          className="min-w-0 flex-1 truncate text-left text-2xs font-medium text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
        >
          {t('Poin Jawaban Berbasis CV')}
          {effectiveMode === 'live_dub' && !showCvZone && (
            <span className="ml-1.5 text-muted-foreground/60">{t('(ringkas)')}</span>
          )}
        </button>
        <div className="flex shrink-0 items-center gap-1">
          {showCvZone && (
            <button
              type="button"
              onClick={onToggleAnswerLanguage}
              className="rounded px-1 text-3xs font-semibold uppercase text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground cursor-pointer"
              title={t('Bahasa jawaban')}
            >
              {answerLanguage}
            </button>
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={showCvZone ? t('Sembunyikan poin jawaban') : t('Tampilkan poin jawaban')}
            className="flex size-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground cursor-pointer"
          >
            <ChevronDown
              className={cn('size-3.5 transition-transform', showCvZone && 'rotate-180')}
            />
          </button>
        </div>
      </div>

      {showCvZone && (
        <div className="divide-y divide-border/50 border-t border-border/50">
          {bullets.length > 0 ? (
            bullets.map((bullet, index) => (
              <div
                key={`${index}-${bullet.slice(0, 12)}`}
                className="group flex items-start justify-between gap-2 px-3 py-2 transition-colors hover:bg-muted/30"
              >
                <p className="min-w-0 text-xs leading-relaxed text-foreground">
                  <span className="mr-1.5 text-primary">•</span>
                  {bullet}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopyBullet(bullet, index)}
                  className="shrink-0 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                  title={t('Salin poin')}
                >
                  {copiedIdx === index ? (
                    <Check className="size-3 text-accent-teal-text" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                </button>
              </div>
            ))
          ) : (
            <p className="px-3 py-2 text-2xs leading-relaxed text-muted-foreground">
              {t('2–3 poin jawaban ringkas (<400ms) yang disesuaikan dengan CV Anda akan muncul di sini.')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
