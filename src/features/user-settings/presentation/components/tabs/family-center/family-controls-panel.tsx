import { useState, useEffect } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type {
  FamilyConnection,
  FamilySafeguardsConfig,
  FamilyScreenTimeConfig,
  FamilySpendingCapConfig,
} from '@/features/user-settings/data/datasources/security-api';
import { FamilyScreenTimeSection } from '@/features/user-settings/presentation/components/tabs/family-center/family-screen-time-section';
import { FamilySpendingCapSection } from '@/features/user-settings/presentation/components/tabs/family-center/family-spending-cap-section';
import { FamilySafeguardsSection } from '@/features/user-settings/presentation/components/tabs/family-center/family-safeguards-section';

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

export function FamilyControlsPanel({
  teens,
  selectedTeenId,
  onSelectTeenId,
  onSaveControls,
}: FamilyControlsPanelProps) {
  const { t } = useTranslation();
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

      <FamilyScreenTimeSection
        screenTime={screenTime}
        setScreenTime={setScreenTime}
        usedToday={usedToday}
        onToggleDay={toggleDay}
      />

      <FamilySpendingCapSection
        spendingCap={spendingCap}
        setSpendingCap={setSpendingCap}
        monthlySpent={monthlySpent}
      />

      <FamilySafeguardsSection
        safeguards={safeguards}
        setSafeguards={setSafeguards}
      />
    </div>
  );
}
