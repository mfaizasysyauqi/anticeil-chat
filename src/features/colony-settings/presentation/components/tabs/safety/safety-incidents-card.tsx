import { ShieldAlert, ShieldCheck, AlertTriangle } from 'lucide-react';
import {
  SettingsCard,
  SettingsBadge,
  SettingsEmptyState,
  SettingsListCard,
  SettingsListRow,
} from '@/shared/ui/settings-ui';
import type { ColonyAuditEntry } from '@/features/chat/domain/entities/chat-types';

interface SafetyIncidentsCardProps {
  incidents: ColonyAuditEntry[];
  t: (key: string, params?: Record<string, any>) => string;
}

export function SafetyIncidentsCard({
  incidents,
  t,
}: SafetyIncidentsCardProps) {
  return (
    <SettingsCard padding="lg" className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-warning" />
          <h3 className="text-sm font-bold text-foreground">
            {t('Log Insiden AutoMod & Peringatan Keamanan')}
          </h3>
          <SettingsBadge tone="warning">
            {incidents.length} {t('kejadian')}
          </SettingsBadge>
        </div>
        <span className="text-xss text-muted-foreground">
          {t('Realtime Socket Updates')}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        {t('Riwayat penegakan otomatis AutoMod, pemblokiran kata terlarang, proteksi anti-raid, dan pembaruan keamanan colony.')}
      </p>

      {incidents.length === 0 ? (
        <SettingsEmptyState
          icon={<ShieldCheck className="w-5 h-5 text-success" />}
          title={t('Tidak Ada Insiden Pelanggaran')}
          description={t('Colony Anda aman dan seluruh pesan yang dikirim mematuhi standar keamanan komunitas.')}
          className="py-6"
        />
      ) : (
        <SettingsListCard className="max-h-56 overflow-y-auto custom-scrollbar">
          {incidents.map((inc) => {
            const details = (inc.details as any) || {};
            const isBlock = inc.action === 'AUTOMOD_BLOCK';
            return (
              <SettingsListRow key={inc.id} interactive className="p-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={
                      isBlock
                        ? 'w-7 h-7 rounded-lg border border-destructive/50 text-destructive flex items-center justify-center shrink-0'
                        : 'w-7 h-7 rounded-lg border border-primary/50 text-primary flex items-center justify-center shrink-0'
                    }
                  >
                    {isBlock ? <AlertTriangle className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-foreground truncate">
                        {inc.targetName || inc.actorName}
                      </span>
                      <SettingsBadge className="rounded-sm font-mono py-0">
                        {inc.action}
                      </SettingsBadge>
                    </div>
                    <p className="text-2xs text-muted-foreground truncate">
                      {details.matchedKeyword || details.keyword
                        ? t('Kata/Pemicu: "{{keyword}}"', { keyword: details.matchedKeyword || details.keyword })
                        : details.reason
                        ? details.reason
                        : details.channelId
                        ? t('Saluran: #{{channel}}', { channel: details.channelId })
                        : inc.action}
                    </p>
                  </div>
                </div>

                <span className="text-xss text-muted-foreground shrink-0 font-mono">
                  {new Date(inc.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </SettingsListRow>
            );
          })}
        </SettingsListCard>
      )}
    </SettingsCard>
  );
}
