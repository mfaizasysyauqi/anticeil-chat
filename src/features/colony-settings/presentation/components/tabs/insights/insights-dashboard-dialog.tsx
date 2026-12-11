import { LineChart, Download } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/ui/dialog';
import {
  SettingsBadge,
  SettingsButton,
  SettingsCard,
  SettingsListCard,
  SettingsListRow,
} from '@/shared/ui/settings-ui';
import type { ColonyInsights } from '@/features/chat/domain/entities/chat-types';

interface InsightsDashboardDialogProps {
  t: (key: string, params?: Record<string, any>) => string;
  tx: (key: string, params?: Record<string, any>) => string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  insights: ColonyInsights | null;
  activeColonyName: string;
  dailyActivity: ColonyInsights['dailyActivity'];
  overview: ColonyInsights['overview'];
  onExportJson: () => void;
  onExportCsv: () => void;
}

export function InsightsDashboardDialog({
  t,
  tx,
  open,
  onOpenChange,
  insights,
  activeColonyName,
  dailyActivity,
  overview,
  onExportJson,
  onExportCsv,
}: InsightsDashboardDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="max-h-[85vh] overflow-y-auto custom-scrollbar">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <LineChart className="w-5 h-5 text-primary" />
            <span>{t('Dasbor Lengkap Colony Insights')} - {activeColonyName}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Tinjauan statistik menyeluruh, demografi pesan, dan pertumbuhan komunitas.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Quick Summary Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <SettingsCard padding="sm">
              <span className="text-xss text-muted-foreground font-semibold uppercase block">
                {t('Total Pesan Dikirim')}
              </span>
              <span className="text-lg font-bold text-foreground">
                {dailyActivity.reduce((acc, c) => acc + c.messages, 0)}
              </span>
            </SettingsCard>
            <SettingsCard padding="sm">
              <span className="text-xss text-muted-foreground font-semibold uppercase block">
                {t('Communicators Unik')}
              </span>
              <span className="text-lg font-bold text-foreground">
                {overview.communicators}
              </span>
            </SettingsCard>
            <SettingsCard padding="sm">
              <span className="text-xss text-muted-foreground font-semibold uppercase block">
                {t('Waktu Aktif Puncak')}
              </span>
              <span className="text-lg font-bold text-primary">
                {insights?.peakHoursSummary || '19:00 - 22:00'}
              </span>
            </SettingsCard>
          </div>

          {/* Channels ranking full table */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
              {t('Peringkat Partisipasi Saluran Komunitas')}
            </h4>
            <SettingsListCard>
              {(insights?.channelBreakdown || []).map((ch, idx) => (
                <SettingsListRow key={ch.channelId} interactive className="p-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-xss font-bold text-muted-foreground w-4">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-foreground">{ch.channelName}</span>
                    <SettingsBadge tone="default" className="rounded px-1.5 py-0">
                      {ch.channelType}
                    </SettingsBadge>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-muted-foreground">
                      {tx('{{count}} pesan', { count: ch.messageCount })}
                    </span>
                    <span className="font-bold text-primary">{ch.percent}%</span>
                  </div>
                </SettingsListRow>
              ))}
            </SettingsListCard>
          </div>

          {/* Export actions */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <SettingsButton
              variant="outline"
              size="sm"
              onClick={onExportJson}
            >
              <Download className="w-3.5 h-3.5" />
              {t('Unduh JSON')}
            </SettingsButton>
            <SettingsButton
              variant="primary"
              size="sm"
              onClick={onExportCsv}
            >
              <Download className="w-3.5 h-3.5" />
              {t('Unduh CSV')}
            </SettingsButton>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
