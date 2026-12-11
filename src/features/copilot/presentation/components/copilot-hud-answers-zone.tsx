import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { useTranslation } from '@/core/i18n';
import type { CopilotMode } from '@/features/copilot/data/datasources/copilot-api';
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

  return (
    <div className="rounded-xl border border-border bg-muted/20 overflow-hidden">
      <button
        type="button"
        onClick={() => setIsCvExpandedManual(!showCvZone)}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-muted/30 cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xss font-bold uppercase tracking-wider text-accent-cyan-text truncate">
            {t('Poin Jawaban Berbasis CV')}
          </span>
          {effectiveMode === 'live_dub' && !showCvZone && (
            <Badge variant="outline" className="text-[9px] text-muted-foreground">
              {t('Ringkas (Live Dub)')}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {showCvZone && (
            <span
              onClick={(e) => {
                e.stopPropagation();
                onToggleAnswerLanguage();
              }}
              className="px-1.5 py-0.5 rounded bg-background/70 border border-border text-[9px] font-bold uppercase text-foreground hover:border-accent-cyan"
            >
              {answerLanguage}
            </span>
          )}
          {showCvZone ? (
            <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
          )}
        </div>
      </button>

      {showCvZone && (
        <div className="px-3 pb-3 pt-1 space-y-1.5 border-t border-border/60">
          {latestQuestion?.bullets && latestQuestion.bullets.length > 0 ? (
            latestQuestion.bullets.map((b, i) => (
              <div
                key={`${i}-${b.slice(0, 12)}`}
                className="flex items-start justify-between gap-2 rounded-lg border border-accent-cyan/25 bg-accent-cyan/5 px-2.5 py-2"
              >
                <p className="text-xs leading-snug text-foreground">
                  <span className="text-accent-cyan-text font-bold mr-1.5">•</span>
                  {b}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopyBullet(b, i)}
                  className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
                  title={t('Salin poin')}
                >
                  {copiedIdx === i ? (
                    <Check className="w-3 h-3 text-accent-teal-text" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              </div>
            ))
          ) : (
            <p className="text-2xs text-muted-foreground py-1">
              {t('2–3 poin jawaban ringkas (<400ms) yang disesuaikan dengan CV Anda akan muncul di sini.')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
