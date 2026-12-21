import { useState } from 'react';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import type { CopilotMode } from '@/shared/api/copilot/copilot-api';
import type { CopilotTurnEntry } from './copilot-hud-types';

interface CopilotHudQuestionZoneProps {
  activeTab: CopilotMode;
  latestQuestion: CopilotTurnEntry | null;
  isProcessing: boolean;
  onRequestNextWarmup?: () => void;
}

const textButton =
  'rounded px-1.5 py-0.5 text-xss font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

export function CopilotHudQuestionZone({
  activeTab,
  latestQuestion,
  isProcessing,
  onRequestNextWarmup,
}: CopilotHudQuestionZoneProps) {
  const { t } = useTranslation();
  const [showOriginalEn, setShowOriginalEn] = useState(false);

  return (
    <div className="space-y-2" aria-live="polite">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-baseline gap-1.5 text-2xs font-medium text-muted-foreground">
          <span className="truncate">
            {activeTab === 'warm_up' ? t('AI Mock Interviewer') : t('Pertanyaan Pewawancara')}
          </span>
          {latestQuestion?.latencyMs ? (
            <span className="shrink-0 text-muted-foreground/60 tabular-nums">
              {latestQuestion.latencyMs}ms
            </span>
          ) : null}
        </span>

        <div className="flex shrink-0 items-center gap-0.5">
          {activeTab === 'warm_up' && onRequestNextWarmup && (
            <button
              type="button"
              onClick={onRequestNextWarmup}
              disabled={isProcessing}
              className={textButton}
            >
              {t('Pertanyaan Berikutnya')}
            </button>
          )}
          {latestQuestion?.originalQuestion && (
            <button
              type="button"
              onClick={() => setShowOriginalEn((value) => !value)}
              className={cn(textButton, showOriginalEn && 'bg-muted/60 text-foreground')}
            >
              {showOriginalEn ? t('Sembunyikan EN') : t('Lihat EN')}
            </button>
          )}
        </div>
      </div>

      {latestQuestion ? (
        <div className="space-y-2">
          <p className="text-sm font-medium leading-relaxed text-foreground">
            {latestQuestion.translatedQuestionId || latestQuestion.originalQuestion}
          </p>
          {showOriginalEn && latestQuestion.originalQuestion && (
            <p className="rounded-md bg-muted/40 px-2.5 py-1.5 text-2xs italic leading-relaxed text-muted-foreground">
              {latestQuestion.originalQuestion}
            </p>
          )}
          {latestQuestion.warmupFeedback && (
            <p className="text-2xs leading-relaxed text-accent-teal-text">
              <span className="font-semibold">{t('Feedback:')}</span>{' '}
              {latestQuestion.warmupFeedback}
            </p>
          )}
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {activeTab === 'warm_up'
            ? t('Klik Rekam atau "Pertanyaan Berikutnya" untuk mulai latihan wawancara tanpa memotong Dew.')
            : t('Mulai dengarkan pewawancara (Tab Audio / Mic) atau ketik pertanyaan di bawah.')}
        </p>
      )}
    </div>
  );
}
