import { useQuery } from '@tanstack/react-query';
import { useTranslation } from '@/core/i18n';
import { studioApi } from '@/shared/api/studio/studio-api';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** index;
  return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

export function StorageCard() {
  const { t } = useTranslation();

  const summaryQuery = useQuery({
    queryKey: ['storage', 'summary'],
    queryFn: () => studioApi.storageSummary(),
    refetchInterval: 60_000,
  });

  const data = summaryQuery.data;
  if (!data) return null;

  const percent =
    data.antapps.quotaBytes > 0
      ? Math.min(100, Math.round((data.antapps.usedBytes / data.antapps.quotaBytes) * 100))
      : 0;

  return (
    <div className="space-y-1 rounded-xl border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold">{t('Antapps Storage')}</p>
        <span className="text-2xs text-muted-foreground">
          {formatBytes(data.antapps.usedBytes)} / {formatBytes(data.antapps.quotaBytes)}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="text-2xs text-muted-foreground">
        {t('Hasil & arsip tersimpan {{days}} hari di plan ini.', {
          days: data.antapps.retentionDays,
        })}
      </p>
      <p className="text-2xs text-muted-foreground">
        {t('Sumber upload {{uploads}} · Hasil run {{runs}}', {
          uploads: formatBytes(data.antapps.uploadsBytes || 0),
          runs: formatBytes(data.antapps.runsBytes || 0),
        })}
      </p>
    </div>
  );
}
