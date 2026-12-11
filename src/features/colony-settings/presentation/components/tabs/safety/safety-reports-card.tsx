import { Flag, Trash2, CheckCircle2, XCircle } from 'lucide-react';
import {
  SettingsCard,
  SettingsBadge,
  SettingsButton,
  SettingsEmptyState,
  SettingsListCard,
  SettingsListRow,
} from '@/shared/ui/settings-ui';
import type { ColonyModReport } from '@/features/chat/domain/entities/chat-types';

interface SafetyReportsCardProps {
  reports: ColonyModReport[];
  resolvingReportId: string | null;
  onResolve: (
    report: ColonyModReport,
    status: 'resolved' | 'dismissed',
    deleteMessage?: boolean,
  ) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function SafetyReportsCard({
  reports,
  resolvingReportId,
  onResolve,
  t,
}: SafetyReportsCardProps) {
  return (
    <SettingsCard padding="lg" className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Flag className="w-4 h-4 text-destructive" />
          <h3 className="text-sm font-bold text-foreground">
            {t('Antrean Laporan Pesan Masuk')}
          </h3>
          <SettingsBadge tone={reports.some((r) => r.status === 'open') ? 'destructive' : 'default'}>
            {reports.filter((r) => r.status === 'open').length} {t('terbuka')}
          </SettingsBadge>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {t('Tinjau pesan yang dilaporkan oleh anggota colony, hapus konten melanggar secara langsung, atau tandai selesai.')}
      </p>

      {reports.length === 0 ? (
        <SettingsEmptyState
          icon={<Flag className="w-5 h-5 text-muted-foreground" />}
          title={t('Belum Ada Laporan Pesan')}
          description={t('Laporan anggota terhadap pesan di saluran colony akan muncul di sini untuk ditinjau moderator.')}
          className="py-6"
        />
      ) : (
        <SettingsListCard className="max-h-72 overflow-y-auto custom-scrollbar">
          {reports.map((rep) => {
            const isOpen = rep.status === 'open';
            return (
              <SettingsListRow key={rep.id} className="p-3.5 flex-col sm:flex-row sm:items-center items-start gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-foreground">
                      {rep.senderName || rep.senderId || t('Anggota')}
                    </span>
                    <SettingsBadge tone={isOpen ? 'destructive' : 'default'}>
                      {rep.status}
                    </SettingsBadge>
                    <span className="text-xss text-muted-foreground">
                      {t('Dilaporkan oleh')} {rep.reporterName || rep.reporterId}
                    </span>
                  </div>
                  <p className="text-2xs text-warning-text font-medium">
                    {t('Alasan')}: {rep.reason}
                  </p>
                  {rep.contentSnapshot && (
                    <p className="text-2xs text-muted-foreground bg-muted/40 px-2.5 py-1.5 rounded-md border border-border/50 break-words">
                      "{rep.contentSnapshot}"
                    </p>
                  )}
                </div>
                {isOpen && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <SettingsButton
                      size="sm"
                      variant="destructive"
                      disabled={resolvingReportId === rep.id}
                      onClick={() => onResolve(rep, 'resolved', true)}
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{t('Hapus Pesan')}</span>
                    </SettingsButton>
                    <SettingsButton
                      size="sm"
                      variant="outline"
                      disabled={resolvingReportId === rep.id}
                      onClick={() => onResolve(rep, 'resolved', false)}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                    </SettingsButton>
                    <SettingsButton
                      size="sm"
                      variant="ghost"
                      disabled={resolvingReportId === rep.id}
                      onClick={() => onResolve(rep, 'dismissed', false)}
                    >
                      <XCircle className="w-3 h-3" />
                    </SettingsButton>
                  </div>
                )}
              </SettingsListRow>
            );
          })}
        </SettingsListCard>
      )}
    </SettingsCard>
  );
}
