import { LineChart } from 'lucide-react';
import { SettingsCard } from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';
import type { ColonyInsights } from '@/features/chat/domain/entities/chat-types';

interface InsightsActivityChartProps {
  t: (key: string, params?: Record<string, any>) => string;
  tx: (key: string, params?: Record<string, any>) => string;
  dailyActivity: ColonyInsights['dailyActivity'];
  maxDailyMsgs: number;
  avgDailyMsgs: number;
  days: number;
  hoveredDay: ColonyInsights['dailyActivity'][number] | null;
  setHoveredDay: (day: ColonyInsights['dailyActivity'][number] | null) => void;
}

export function InsightsActivityChart({
  t,
  tx,
  dailyActivity,
  maxDailyMsgs,
  avgDailyMsgs,
  days,
  hoveredDay,
  setHoveredDay,
}: InsightsActivityChartProps) {
  return (
    <SettingsCard padding="lg" className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <LineChart className="w-4 h-4 text-primary" />
          <div>
            <h3 className="text-sm font-bold text-foreground">
              {t('Tren Aktivitas Pesan & Percakapan Harian')}
            </h3>
            <p className="text-2xs text-muted-foreground">
              {t('Rata-rata')} <span className="font-semibold text-foreground">{avgDailyMsgs}</span> {t('pesan / hari selama')} {days} {t('hari terakhir')}
            </p>
          </div>
        </div>

        {hoveredDay && (
          <div className="text-right text-xs bg-transparent px-2.5 py-1 rounded-md border border-border">
            <span className="text-muted-foreground">{hoveredDay.date}: </span>
            <span className="font-bold text-primary">
              {tx('{{count}} pesan', { count: hoveredDay.messages })}
            </span>
            <span className="text-muted-foreground text-xss ml-1.5">
              ({tx('{{count}} chatter', { count: hoveredDay.activeMembers })})
            </span>
          </div>
        )}
      </div>

      {/* Interactive Bar Chart */}
      <div className="pt-2">
        <div className="h-40 w-full rounded-xl bg-transparent border border-border p-3 flex items-end justify-between gap-1 sm:gap-1.5">
          {dailyActivity.map((day, i) => {
            const heightPct = Math.max(8, Math.round((day.messages / maxDailyMsgs) * 100));
            const isHovered = hoveredDay?.date === day.date;
            return (
              <div
                key={day.date || i}
                onMouseEnter={() => setHoveredDay(day)}
                onMouseLeave={() => setHoveredDay(null)}
                className="flex-1 h-full flex flex-col justify-end items-center group cursor-pointer relative"
              >
                <div
                  style={{ height: `${heightPct}%` }}
                  className={cn(
                    'w-full max-w-[28px] rounded-t transition-all duration-200',
                    isHovered
                      ? 'bg-primary ring-2 ring-primary/40 shadow-md shadow-primary/20'
                      : 'bg-primary/70 hover:bg-primary'
                  )}
                />
                {/* Tooltip bubble on hover */}
                {isHovered && (
                  <div className="absolute -top-10 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap rounded-md bg-popover px-2 py-1 text-xss font-semibold text-popover-foreground shadow-lg border border-border">
                    {tx('{{count}} pesan', { count: day.messages })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Date Axis labels */}
        <div className="flex justify-between text-xss text-muted-foreground pt-2 px-1">
          <span>{dailyActivity[0]?.date || t('Awal Periode')}</span>
          <span>{dailyActivity[Math.floor(dailyActivity.length / 2)]?.date || t('Tengah')}</span>
          <span>{dailyActivity[dailyActivity.length - 1]?.date || t('Hari Ini')}</span>
        </div>
      </div>
    </SettingsCard>
  );
}
