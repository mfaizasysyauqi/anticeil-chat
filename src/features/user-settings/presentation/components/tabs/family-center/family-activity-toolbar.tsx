import { RefreshCw, Shield, Info } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { FamilyConnection } from '@/features/user-settings/data/datasources/security-api';

interface FamilyActivityToolbarProps {
  teens: FamilyConnection[];
  guardians: FamilyConnection[];
  selectedMemberId: string;
  onSelectMemberId: (memberId: string) => void;
  days: number;
  onChangeDays: (days: number) => void;
  onShowGuide: () => void;
  onRefresh: () => void;
  isLoading: boolean;
}

export function FamilyActivityToolbar({
  teens,
  guardians,
  selectedMemberId,
  onSelectMemberId,
  days,
  onChangeDays,
  onShowGuide,
  onRefresh,
  isLoading,
}: FamilyActivityToolbarProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border border-border rounded-xl p-3.5 shadow-xs">
      <div className="flex items-center gap-2 flex-wrap">
        {teens.length > 0 &&
          teens.map((teen) => {
            const tid = teen.targetUserId || teen.id;
            const isSelected = selectedMemberId === tid;
            return (
              <button
                key={teen.id}
                type="button"
                onClick={() => onSelectMemberId(tid)}
                className={cn(
                  'flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer',
                  isSelected
                    ? 'bg-primary/15 border-primary text-primary'
                    : 'bg-muted/30 border-border text-muted-foreground hover:text-foreground',
                )}
              >
                <span className="size-5 rounded-full bg-primary/20 text-primary text-xss font-bold flex items-center justify-center">
                  {teen.name.replace('@', '').slice(0, 2).toUpperCase()}
                </span>
                <span className="truncate max-w-[140px]">{teen.name}</span>
              </button>
            );
          })}

        {(guardians.length > 0 || teens.length === 0) && (
          <button
            type="button"
            onClick={() => onSelectMemberId('me')}
            className={cn(
              'flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer',
              selectedMemberId === 'me'
                ? 'bg-primary/15 border-primary text-primary'
                : 'bg-muted/30 border-border text-muted-foreground hover:text-foreground',
            )}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{t('Aktivitas Saya (Transparan)')}</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        {[7, 14, 30].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => onChangeDays(d)}
            className={cn(
              'px-2.5 py-1 rounded-md text-2xs font-semibold border cursor-pointer transition-colors',
              days === d
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-muted/30 border-border text-muted-foreground hover:text-foreground',
            )}
          >
            {d}H
          </button>
        ))}
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onShowGuide}
          className="h-7 px-2.5 text-2xs gap-1 cursor-pointer"
        >
          <Info className="w-3.5 h-3.5" />
          <span>{t('Panduan')}</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onRefresh}
          disabled={isLoading}
          className="h-7 px-2.5 text-2xs gap-1 cursor-pointer"
        >
          <RefreshCw className={cn('w-3.5 h-3.5', isLoading && 'animate-spin')} />
        </Button>
      </div>
    </div>
  );
}
