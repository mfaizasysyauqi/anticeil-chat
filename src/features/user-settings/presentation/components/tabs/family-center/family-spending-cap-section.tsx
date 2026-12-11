import type { Dispatch, SetStateAction } from 'react';
import { Coins, Bell } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { Input } from '@/shared/ui/input';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { FamilySpendingCapConfig } from '@/features/user-settings/data/datasources/security-api';

const SPENDING_PRESETS = [50000, 150000, 250000, 500000, 1000000];

interface FamilySpendingCapSectionProps {
  spendingCap: FamilySpendingCapConfig;
  setSpendingCap: Dispatch<SetStateAction<FamilySpendingCapConfig>>;
  monthlySpent: number;
}

export function FamilySpendingCapSection({
  spendingCap,
  setSpendingCap,
  monthlySpent,
}: FamilySpendingCapSectionProps) {
  const { t, locale } = useTranslation();

  return (
    <div className="p-4 rounded-xl border border-border bg-card space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="size-8 rounded-lg bg-warning/10 text-warning-text flex items-center justify-center shrink-0 mt-0.5">
            <Coins className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-foreground">{t('Batas Pengeluaran Bulanan (Spending Cap)')}</h4>
            <p className="text-2xs text-muted-foreground leading-relaxed mt-0.5">
              {t('Tetapkan anggaran bulanan pembelian Shop, Hadiah, dan Boost untuk akun remaja. Tidak termasuk langganan berkala.')}
            </p>
            <div className="text-2xs font-semibold text-warning-text mt-1">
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
  );
}
