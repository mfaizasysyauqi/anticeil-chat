import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';

export interface CallsPaginationProps {
  safePage: number;
  totalPages: number;
  pageStart: number;
  pageEnd: number;
  totalCalls: number;
  onPrev: () => void;
  onNext: () => void;
}

export function CallsPagination({
  safePage,
  totalPages,
  pageStart,
  pageEnd,
  totalCalls,
  onPrev,
  onNext,
}: CallsPaginationProps) {
  const { t } = useTranslation();

  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between pt-4 border-t border-border/60 text-xs">
      <span className="text-muted-foreground text-2xs">
        {t('Menampilkan {{start}}-{{end}} dari {{total}} panggilan', {
          start: pageStart,
          end: pageEnd,
          total: totalCalls,
        })}
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="outline"
          disabled={safePage <= 1}
          onClick={onPrev}
          className="h-7 px-2.5 text-xs gap-1 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t('Sebelumnya')}</span>
        </Button>
        <span className="px-2 text-xs font-semibold text-foreground font-mono">
          {safePage} / {totalPages}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={safePage >= totalPages}
          onClick={onNext}
          className="h-7 px-2.5 text-xs gap-1 cursor-pointer"
        >
          <span className="hidden sm:inline">{t('Berikutnya')}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}
