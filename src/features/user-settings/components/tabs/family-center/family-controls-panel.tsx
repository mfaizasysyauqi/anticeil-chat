import React, { useState, useEffect } from 'react';
import { Clock, Coins, Shield, Check, Loader2, Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import type {
  FamilyConnection,
  FamilySafeguardsConfig,
  FamilyScreenTimeConfig,
  FamilySpendingCapConfig,
} from '../../../api/security-api';

interface FamilyControlsPanelProps {
  teens: FamilyConnection[];
  selectedTeenId: string;
  onSelectTeenId: (id: string) => void;
  onSaveControls: (
    teenId: string,
    payload: {
      screenTime: FamilyScreenTimeConfig;
      spendingCap: FamilySpendingCapConfig;
      safeguards: FamilySafeguardsConfig;
    },
  ) => Promise<void>;
}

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
const SPENDING_PRESETS = [50000, 150000, 250000, 500000, 1000000];

export function FamilyControlsPanel({
  teens,
  selectedTeenId,
  onSelectTeenId,
  onSaveControls,
}: FamilyControlsPanelProps) {
  const { t, locale } = useTranslation();
  const activeTeen = teens.find((item) => (item.targetUserId || item.id) === selectedTeenId) || teens[0];
  const resolvedTeenId = activeTeen?.targetUserId || activeTeen?.id || '';

  const [screenTime, setScreenTime] = useState<FamilyScreenTimeConfig>({
    enabled: false,
    dailyLimitMinutes: 120,
    bedtimeEnabled: false,
    bedtimeStart: '22:00',
    bedtimeEnd: '06:00',
    allowedDays: [0, 1, 2, 3, 4, 5, 6],
    timezone: 'Asia/Jakarta',
  });
  const [spendingCap, setSpendingCap] = useState<FamilySpendingCapConfig>({
    enabled: false,
    monthlyCapIdr: 250000,
    alertGuardianOnPurchase: true,
  });
  const [safeguards, setSafeguards] = useState<FamilySafeguardsConfig>({
    lockSensitiveFilters: false,
    blockMatureMedia: false,
    blockGraphicMedia: false,
    restrictDmsToFriendsOnly: false,
    restrictFriendRequests: false,
    blockAgeRestrictedCommands: false,
    blockNsfwColonies: false,
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!activeTeen) return;
    if (activeTeen.screenTime) setScreenTime(activeTeen.screenTime);
    if (activeTeen.spendingCap) setSpendingCap(activeTeen.spendingCap);
    if (activeTeen.safeguards) setSafeguards(activeTeen.safeguards);
  }, [activeTeen]);

  if (!activeTeen) {
    return (
      <div className="py-12 px-4 text-center text-xs text-muted-foreground bg-card border border-border rounded-xl">
        {t('Hubungkan minimal 1 akun remaja terlebih dahulu untuk mengatur batas waktu layar, batas belanja, dan pengamanan akun.')}
      </div>
    );
  }

  const toggleDay = (dayId: number) => {
    setScreenTime((prev) => {
      const exists = prev.allowedDays.includes(dayId);
      const next = exists
        ? prev.allowedDays.filter((d) => d !== dayId)
        : [...prev.allowedDays, dayId];
      return { ...prev, allowedDays: next };
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSaveControls(resolvedTeenId, { screenTime, spendingCap, safeguards });
    } finally {
      setIsSaving(false);
    }
  };

  const usedToday = activeTeen.usedMinutesToday ?? 0;
  const monthlySpent = activeTeen.monthlySpentIdr ?? 0;

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Teen selector */}
      <div className="flex items-center justify-between flex-wrap gap-2 bg-card border border-border rounded-xl p-3">
        <div className="flex items-center gap-2 flex-wrap">
          {teens.map((teen) => {
            const tid = teen.targetUserId || teen.id;
            return (
              <button
                key={teen.id}
                type="button"
                onClick={() => onSelectTeenId(tid)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors',
                  tid === resolvedTeenId
                    ? 'bg-primary/15 border-primary text-primary'
                    : 'bg-muted/30 border-border text-muted-foreground hover:text-foreground',
                )}
              >
                {teen.name}
              </button>
            );
          })}
        </div>
        <Button
          type="button"
          size="sm"
          variant="teal"
          disabled={isSaving}
          onClick={handleSave}
          className="h-8 px-4 text-xs font-bold gap-1.5 cursor-pointer"
        >
          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          <span>{t('Simpan Kontrol Wali')}</span>
        </Button>
      </div>

      {/* 1. Screen Time Limits */}
      <div className="p-4 rounded-xl border border-border bg-card space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-foreground">{t('Batas Waktu Layar (Screen Time Limits)')}</h4>
              <p className="text-[11px] text-muted-foreground leading-relaxed mt-0.5">
                {t('Batasi durasi penggunaan harian dan atur jam istirahat malam agar remaja seimbang di dunia nyata.')}
              </p>
              <div className="text-[11px] font-semibold text-primary mt-1">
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
                  <span className="text-[11px] text-muted-foreground">{t('menit')}</span>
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
                      onClick={() => toggleDay(day.id)}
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
                <div className="text-[11px] text-muted-foreground">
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
                  <span className="text-[11px] text-muted-foreground">{t('Mulai Kunci')}</span>
                  <Input
                    type="time"
                    value={screenTime.bedtimeStart}
                    onChange={(e) => setScreenTime((p) => ({ ...p, bedtimeStart: e.target.value }))}
                    className="w-32 h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] text-muted-foreground">{t('Buka Kembali')}</span>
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

      {/* 2. Monthly Spending Cap */}
      <div className="p-4 rounded-xl border border-border bg-card space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="size-8 rounded-lg bg-warning/10 text-warning-text flex items-center justify-center shrink-0 mt-0.5">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-foreground">{t('Batas Pengeluaran Bulanan (Spending Cap)')}</h4>
              <p className="text-[11px] text-muted-foreground leading-relaxed mt-0.5">
                {t('Tetapkan anggaran bulanan pembelian Shop, Hadiah, dan Boost untuk akun remaja. Tidak termasuk langganan berkala.')}
              </p>
              <div className="text-[11px] font-semibold text-warning-text mt-1">
                {t('Terpakai bulan ini')}: Rp {monthlySpent.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}
              </div>
            </div>
          </div>
          <Switch
            checked={spendingCap.enabled}
            onCheckedChange={(val) => setSpendingCap((p) => ({ ...p, enabled: val }))}
          />
        </div>

        {spendingCap.enabled && (
          <div className="pt-3 border-t border-border/60 space-y-3">
            <div className="flex flex-wrap gap-2">
              {SPENDING_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setSpendingCap((p) => ({ ...p, monthlyCapIdr: amt }))}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer',
                    spendingCap.monthlyCapIdr === amt
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-muted/30 border-border text-muted-foreground hover:text-foreground',
                  )}
                >
                  Rp {amt.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Rp</span>
              <Input
                type="number"
                min={0}
                step={10000}
                value={spendingCap.monthlyCapIdr}
                onChange={(e) =>
                  setSpendingCap((p) => ({ ...p, monthlyCapIdr: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-44 h-8 text-xs font-mono"
              />
            </div>
            <div className="flex items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-2 text-xs text-foreground">
                <Bell className="w-3.5 h-3.5 text-muted-foreground" />
                <span>{t('Beri notifikasi instan ke Wali tiap remaja membeli item')}</span>
              </div>
              <Switch
                checked={spendingCap.alertGuardianOnPurchase}
                onCheckedChange={(val) =>
                  setSpendingCap((p) => ({ ...p, alertGuardianOnPurchase: val }))
                }
              />
            </div>
          </div>
        )}
      </div>

      {/* 3. Teen Account Safeguards */}
      <div className="p-4 rounded-xl border border-border bg-card space-y-3">
        <div className="flex items-start gap-3 pb-2 border-b border-border/60">
          <div className="size-8 rounded-lg bg-success/10 text-success-text flex items-center justify-center shrink-0 mt-0.5">
            <Shield className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-foreground">{t('Pengaturan Akun & Keamanan Remaja')}</h4>
            <p className="text-[11px] text-muted-foreground leading-relaxed mt-0.5">
              {t('Kunci filter keamanan di akun remaja agar tidak dapat dilonggarkan secara sepihak tanpa persetujuan Wali.')}
            </p>
          </div>
        </div>

        {[
          {
            key: 'lockSensitiveFilters' as const,
            title: t('Kunci Filter Konten Sensitif (Blur Otomatis)'),
            desc: t('Mencegah remaja menonaktifkan filter konten dewasa atau kekerasan di Izin Pesan.'),
          },
          {
            key: 'blockMatureMedia' as const,
            title: t('Blokir Penuh Media Seksual Dewasa'),
            desc: t('Memaksa filter media dewasa ke mode Blokir di DM dan saluran Colony.'),
          },
          {
            key: 'blockGraphicMedia' as const,
            title: t('Blokir Penuh Media Kekerasan / Grafis'),
            desc: t('Memaksa filter media grafis mengganggu ke mode Blokir di seluruh percakapan.'),
          },
          {
            key: 'restrictDmsToFriendsOnly' as const,
            title: t('Batasi Pesan Langsung (Hanya dari Teman)'),
            desc: t('Menonaktifkan DM langsung dari orang asing atau anggota Colony yang bukan teman.'),
          },
          {
            key: 'restrictFriendRequests' as const,
            title: t('Batasi Permintaan Pertemanan Publik'),
            desc: t('Menonaktifkan permintaan pertemanan dari Semua Orang.'),
          },
          {
            key: 'blockAgeRestrictedCommands' as const,
            title: t('Blokir Perintah & Aplikasi 18+'),
            desc: t('Menonaktifkan akses perintah bot/aplikasi berlabel usia dewasa di DM.'),
          },
          {
            key: 'blockNsfwColonies' as const,
            title: t('Blokir Akses Colony 18+ (NSFW)'),
            desc: t('Melarang akun remaja melihat atau bergabung dengan Colony berlabel pembatasan usia dewasa.'),
          },
        ].map((item) => (
          <div key={item.key} className="flex items-center justify-between gap-4 py-1.5">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">{item.title}</div>
              <div className="text-[11px] text-muted-foreground">{item.desc}</div>
            </div>
            <Switch
              checked={safeguards[item.key]}
              onCheckedChange={(val) => setSafeguards((p) => ({ ...p, [item.key]: val }))}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
