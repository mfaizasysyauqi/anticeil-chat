import { useState } from 'react';
import { Badge } from '@/shared/ui/badge';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import type { CopilotMode } from '@/features/copilot/data/datasources/copilot-api';
import type { CopilotTurnEntry } from './copilot-hud-types';

interface CopilotHudQuestionZoneProps {
  activeTab: CopilotMode;
  latestQuestion: CopilotTurnEntry | null;
  isProcessing: boolean;
  onRequestNextWarmup?: () => void;
}

export function CopilotHudQuestionZone({
  activeTab,
  latestQuestion,
  isProcessing,
  onRequestNextWarmup,
}: CopilotHudQuestionZoneProps) {
  const { t } = useTranslation();
  const [showOriginalEn, setShowOriginalEn] = useState(false);

  return (
    <div className="rounded-xl border border-border bg-muted/25 p-3 space-y-2" aria-live="polite">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-xss font-bold uppercase tracking-wider text-accent-cyan-text">
            {activeTab === 'warm_up' ? t('AI Mock Interviewer') : t('Pertanyaan Pewawancara (ID)')}
          </span>
          {latestQuestion?.latencyMs ? (
            <Badge variant="outline" className="text-[9px] px-1 py-0 border-accent-teal/40 text-accent-teal-text">
              {latestQuestion.latencyMs}ms
            </Badge>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          {activeTab === 'warm_up' && onRequestNextWarmup && (
            <button
              type="button"
              onClick={onRequestNextWarmup}
              disabled={isProcessing}
              className="px-2 py-0.5 rounded bg-accent-teal/15 hover:bg-accent-teal/25 border border-accent-teal/40 text-xss font-bold text-accent-teal-text cursor-pointer"
            >
              {t('Pertanyaan Berikutnya')}
            </button>
          )}
          {latestQuestion?.originalQuestion && (
            <button
              type="button"
              onClick={() => setShowOriginalEn((v) => !v)}
              className={cn(
                'px-1.5 py-0.5 rounded border text-xss font-bold cursor-pointer',
                showOriginalEn
                  ? 'bg-accent-cyan/15 border-accent-cyan text-accent-cyan-text'
                  : 'bg-background/60 border-border text-muted-foreground hover:text-foreground'
              )}
            >
              {showOriginalEn ? t('Sembunyikan EN') : t('Lihat EN')}
            </button>
          )}
        </div>
      </div>

      {latestQuestion ? (
        <div className="space-y-1.5">
          <p className="text-xs sm:text-[13px] font-medium leading-relaxed text-foreground">
            {latestQuestion.translatedQuestionId || latestQuestion.originalQuestion}
          </p>
          {showOriginalEn && latestQuestion.originalQuestion && (
            <p className="text-2xs text-muted-foreground italic border-l-2 border-accent-cyan/40 pl-2">
              {latestQuestion.originalQuestion}
            </p>
          )}
          {latestQuestion.warmupFeedback && (
            <div className="rounded-lg bg-accent-teal/10 border border-accent-teal/30 px-2.5 py-1.5 text-2xs text-accent-teal-text">
              <span className="font-bold">{t('Feedback:')} </span>
              {latestQuestion.warmupFeedback}
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {activeTab === 'warm_up'
            ? t('Klik Rekam atau "Pertanyaan Berikutnya" untuk mulai latihan wawancara tanpa memotong Dew.')
            : t('Mulai dengarkan pewawancara (Tab Audio / Mic) atau ketik pertanyaan di bawah.')}
        </p>
      )}
    </div>
  );
}
