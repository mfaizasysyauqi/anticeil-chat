import { ArrowLeft, Sliders } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { FamilyConnection, FamilyPendingRequest } from '@/features/user-settings/data/datasources/security-api';

type FamilySubTab = 'activity' | 'family' | 'controls' | 'settings';

interface FamilyCenterHeaderProps {
  onBack?: () => void;
  enableFamilyTab: boolean;
  activeSubTab: FamilySubTab;
  setActiveSubTab: (tab: FamilySubTab) => void;
  setShowOnboardingGuide: (val: boolean) => void;
  pendingIncoming: FamilyPendingRequest[];
  teens: FamilyConnection[];
}

export function FamilyCenterHeader({
  onBack,
  enableFamilyTab,
  activeSubTab,
  setActiveSubTab,
  setShowOnboardingGuide,
  pendingIncoming,
  teens,
}: FamilyCenterHeaderProps) {
  const { t } = useTranslation();
  return (
    <>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 hover:text-foreground transition-colors cursor-pointer group"
            title={t('Kembali ke Akun')}
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            <span>{t('Account')}</span>
          </button>
          <span className="text-muted-foreground/40">/</span>
          <span className="text-foreground font-bold">{t('Family Center')}</span>
        </div>

        {!enableFamilyTab && (
          <span className="text-2xs px-2 py-0.5 rounded-full bg-warning/15 text-warning-text font-semibold">
            {t('Tab Family Center dinonaktifkan')}
          </span>
        )}
      </div>

      {/* Subtabs */}
      <div className="flex items-center border-b border-border/60 gap-6 sm:gap-8 text-xs font-bold overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => {
            setActiveSubTab('activity');
            setShowOnboardingGuide(false);
          }}
          className={cn(
            'pb-2.5 transition-colors relative cursor-pointer whitespace-nowrap',
            activeSubTab === 'activity'
              ? 'text-primary border-b-2 border-primary font-bold'
              : 'text-muted-foreground hover:text-foreground font-semibold',
          )}
        >
          {t('Activity')}
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('family')}
          className={cn(
            'pb-2.5 transition-colors relative cursor-pointer whitespace-nowrap flex items-center gap-1.5',
            activeSubTab === 'family'
              ? 'text-primary border-b-2 border-primary font-bold'
              : 'text-muted-foreground hover:text-foreground font-semibold',
          )}
        >
          <span>{t('My Family')}</span>
          {pendingIncoming.length > 0 && (
            <span className="px-1.5 py-0.2 text-xss rounded-full bg-destructive-solid text-destructive-foreground font-bold">
              {pendingIncoming.length}
            </span>
          )}
        </button>

        {teens.length > 0 && (
          <button
            type="button"
            onClick={() => setActiveSubTab('controls')}
            className={cn(
              'pb-2.5 transition-colors relative cursor-pointer whitespace-nowrap flex items-center gap-1.5',
              activeSubTab === 'controls'
                ? 'text-primary border-b-2 border-primary font-bold'
                : 'text-muted-foreground hover:text-foreground font-semibold',
            )}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{t('Kontrol Wali')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveSubTab('settings')}
          className={cn(
            'pb-2.5 transition-colors relative cursor-pointer whitespace-nowrap',
            activeSubTab === 'settings'
              ? 'text-primary border-b-2 border-primary font-bold'
              : 'text-muted-foreground hover:text-foreground font-semibold',
          )}
        >
          {t('Settings')}
        </button>
      </div>
    </>
  );
}
