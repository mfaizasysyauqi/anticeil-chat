import { Clock, BarChart2, Volume2, Hash, MessagesSquare } from 'lucide-react';
import { SettingsCard, SettingsBadge } from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';
import type { ColonyInsights } from '@/features/chat/domain/entities/chat-types';

interface InsightsHourlyChannelsProps {
  t: (key: string, params?: Record<string, any>) => string;
  tx: (key: string, params?: Record<string, any>) => string;
  insights: ColonyInsights | null;
  hourlyDistribution: ColonyInsights['hourlyDistribution'];
  maxHourlyCount: number;
}

export function InsightsHourlyChannels({
  t,
  tx,
  insights,
  hourlyDistribution,
  maxHourlyCount,
}: InsightsHourlyChannelsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Peak Hours (24-Hour Distribution) */}
      <SettingsCard padding="lg" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-bold text-foreground">
              {t('Jam Puncak Komunitas')}
            </h3>
          </div>
          <SettingsBadge tone="primary" className="text-2xs rounded-md">
            {insights?.peakHoursSummary || t('19:00 - 22:00 WIB')}
          </SettingsBadge>
        </div>
        <p className="text-2xs text-muted-foreground">
          {t('Distribusi pesan berdasarkan jam dalam 24 jam (paling ramai di malam hari).')}
        </p>

        {/* Hourly Bar Histogram */}
        <div className="h-28 w-full rounded-xl bg-transparent border border-border p-2.5 flex items-end justify-between gap-1">
          {hourlyDistribution.map((h) => {
            const heightPct = Math.max(6, Math.round((h.count / maxHourlyCount) * 100));
            const isPeak = h.hour >= 18 && h.hour <= 22;
            return (
              <div
                key={h.hour}
                className="flex-1 h-full flex flex-col justify-end items-center group relative cursor-pointer"
                title={tx('{{hour}}: {{count}} pesan', { hour: h.hourLabel, count: h.count })}
              >
                <div
                  style={{ height: `${heightPct}%` }}
                  className={cn(
                    'w-full rounded-t transition-all',
                    isPeak
                      ? 'bg-primary'
                      : 'bg-primary/40 group-hover:bg-primary/70'
                  )}
                />
              </div>
            );
          })}
        </div>
        <div className="flex justify-between text-xss text-muted-foreground px-1">
          <span>00:00</span>
          <span>06:00</span>
          <span>12:00</span>
          <span>18:00</span>
          <span>23:00</span>
        </div>
      </SettingsCard>

      {/* Top Channels Breakdown */}
      <SettingsCard padding="lg" className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-bold text-foreground">
              {t('Saluran Paling Aktif')}
            </h3>
          </div>
          <span className="text-2xs text-muted-foreground">
            {insights?.channelBreakdown?.length || 0} {t('saluran')}
          </span>
        </div>

        <div className="space-y-3 max-h-52 overflow-y-auto custom-scrollbar pr-1">
          {(insights?.channelBreakdown || []).map((ch) => {
            const isVoice = ch.channelType === 'voice';
            const isForum = ch.channelType === 'forum';
            return (
              <div key={ch.channelId} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 font-medium truncate max-w-[200px]">
                    {isVoice ? (
                      <Volume2 className="w-3.5 h-3.5 text-primary shrink-0" />
                    ) : isForum ? (
                      <MessagesSquare className="w-3.5 h-3.5 text-primary shrink-0" />
                    ) : (
                      <Hash className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    )}
                    <span className="truncate">{ch.channelName}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-muted-foreground text-2xs">
                      {ch.messageCount} {t('pesan')}
                    </span>
                    <span className="font-semibold text-foreground text-2xs">
                      {ch.percent}%
                    </span>
                  </div>
                </div>
                <div className="w-full h-1.5 rounded-full border border-border/70 bg-transparent overflow-hidden">
                  <div
                    style={{ width: `${ch.percent}%` }}
                    className="h-full bg-primary rounded-full transition-all"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </SettingsCard>
    </div>
  );
}
