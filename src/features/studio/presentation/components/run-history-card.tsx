import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import type { StudioRun } from '@/shared/api/studio/studio-api';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';

export interface RunHistoryCardProps {
  runs: StudioRun[];
  onSelectRun: (runId: string) => void;
  onDeleteRun?: (runId: string) => void;
  deletingRunId?: string | null;
}

export function RunHistoryCard({
  runs,
  onSelectRun,
  onDeleteRun,
  deletingRunId,
}: RunHistoryCardProps) {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const visibleRuns = showAll ? runs : runs.slice(0, 5);

  return (
    <div className="space-y-1 rounded-xl border border-border bg-card p-3">
      <p className="text-2xs font-semibold text-muted-foreground">{t('Riwayat run')}</p>

      {runs.length === 0 && (
        <p className="text-2xs text-muted-foreground">{t('Belum ada run.')}</p>
      )}

      {visibleRuns.map((run) => (
        <div key={run.id} className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-w-0 flex-1 justify-start gap-2"
            onClick={() => onSelectRun(run.id)}
          >
            <Badge variant="outline" className="text-3xs">
              {run.status}
            </Badge>
            <span className="truncate font-mono text-2xs text-muted-foreground">{run.id}</span>
          </Button>

          {onDeleteRun && (
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              title={t('Hapus run')}
              loading={deletingRunId === run.id}
              onClick={() => {
                if (window.confirm(t('Hapus run ini beserta semua file hasilnya?'))) {
                  onDeleteRun(run.id);
                }
              }}
            >
              <Trash2 />
            </Button>
          )}
        </div>
      ))}

      {runs.length > 5 && (
        <Button
          type="button"
          variant="link"
          size="xs"
          className="px-0 text-muted-foreground"
          onClick={() => setShowAll((value) => !value)}
        >
          {showAll
            ? t('Tampilkan lebih sedikit')
            : t('Lihat semua ({{count}})', { count: runs.length })}
        </Button>
      )}
    </div>
  );
}
