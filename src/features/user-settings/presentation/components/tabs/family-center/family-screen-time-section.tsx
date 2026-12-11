import type { Dispatch, SetStateAction } from 'react';
import { Clock } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { Input } from '@/shared/ui/input';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { FamilyScreenTimeConfig } from '@/features/user-settings/data/datasources/security-api';

const WEEKDAYS = [
  { id: 1, label: 'Sen' },
  { id: 2, label: 'Sel' },
  { id: 3, label: 'Rab' },
  { id: 4, label: 'Kam' },
  { id: 5, label: 'Jum' },
  { id: 6, label: 'Sab' },
  { id: 0, label: 'Min' },
];

const DAILY_LIMIT_PRESETS = [60, 120, 180, 240, 360];

interface FamilyScreenTimeSectionProps {
  screenTime: FamilyScreenTimeConfig;
  setScreenTime: Dispatch<SetStateAction<FamilyScreenTimeConfig>>;
  usedToday: number;
  onToggleDay: (dayId: number) => void;
}

export function FamilyScreenTimeSection({
  screenTime,
  setScreenTime,
  usedToday,
  onToggleDay,
}: FamilyScreenTimeSectionProps) {
  const { t } = useTranslation();

  return (
    <div className="p-4 rounded-xl border border-border bg-card space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-foreground">{t('Batas Waktu Layar (Screen Time Limits)')}</h4>
            <p className="text-2xs text-muted-foreground leading-relaxed mt-0.5">
              {t('Batasi durasi penggunaan harian dan atur jam istirahat malam agar remaja seimbang di dunia nyata.')}
            </p>
            <div className="text-2xs font-semibold text-primary mt-1">
              {t('Penggunaan hari ini')}: {usedToday} {t('menit')}
            </div>
          </div>
        </div>
        <Switch
          checked={screenTime.enabled}
          onCheckedChange={(val) => setScreenTime((p) => ({ ...p, enabled: val }))}
        />
      </div>

      {screenTime.enabled && (
        <div className="pt-3 border-t border-border/60 space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-foreground">{t('Batas Harian Maksimal')}</label>
            <div className="flex flex-wrap items-center gap-2">
              {DAILY_LIMIT_PRESETS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setScreenTime((p) => ({ ...p, dailyLimitMinutes: mins }))}
                  className={cn(
                    'px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer',
                    screenTime.dailyLimitMinutes === mins
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-muted/30 border-border text-muted-foreground hover:text-foreground',
                  )}
                >
                  {mins / 60} {t('Jam')}
                </button>
              ))}
              <div className="flex items-center gap-1.5">
                <Input
                  type="number"
                  min={15}
                  max={1440}
                  value={screenTime.dailyLimitMinutes}
                  onChange={(e) =>
                    setScreenTime((p) => ({
                      ...p,
                      dailyLimitMinutes: Math.max(15, Number(e.target.value) || 60),
                    }))
                  }
                  className="w-20 h-7 text-xs"
                />
                <span className="text-2xs text-muted-foreground">{t('menit')}</span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-foreground">{t('Hari yang Diizinkan')}</label>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((day) => {
                const active = screenTime.allowedDays.includes(day.id);
                return (
                  <button
                    key={day.id}
                    type="button"
                    onClick={() => onToggleDay(day.id)}
                    className={cn(
                      'px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer transition-colors',
                      active
                        ? 'bg-success/15 border-success/40 text-success-text'
                        : 'bg-muted/30 border-border text-muted-foreground',
                    )}
                  >
                    {t(day.label)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-1">
            <div>
              <div className="text-xs font-semibold text-foreground">{t('Jam Istirahat / Tidur Terjadwal')}</div>
              <div className="text-2xs text-muted-foreground">
                {t('Kunci akses Anticeil secara otomatis pada rentang jam istirahat.')}
              </div>
            </div>
            <Switch
              checked={screenTime.bedtimeEnabled}
              onCheckedChange={(val) => setScreenTime((p) => ({ ...p, bedtimeEnabled: val }))}
            />
          </div>

          {screenTime.bedtimeEnabled && (
            <div className="flex items-center gap-3 flex-wrap">
              <div className="space-y-1">
                <span className="text-2xs text-muted-foreground">{t('Mulai Kunci')}</span>
                <Input
                  type="time"
                  value={screenTime.bedtimeStart}
                  onChange={(e) => setScreenTime((p) => ({ ...p, bedtimeStart: e.target.value }))}
                  className="w-32 h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <span className="text-2xs text-muted-foreground">{t('Buka Kembali')}</span>
                <Input
                  type="time"
                  value={screenTime.bedtimeEnd}
                  onChange={(e) => setScreenTime((p) => ({ ...p, bedtimeEnd: e.target.value }))}
                  className="w-32 h-8 text-xs"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
