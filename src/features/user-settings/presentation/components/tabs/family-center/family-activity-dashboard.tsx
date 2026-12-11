import React, { useState } from 'react';
import {
  UserPlus,
  Server,
  MessageSquare,
  Phone,
  CreditCard,
  Gift,
  Flag,
} from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { FamilyActivitySummary, FamilyConnection } from '@/features/user-settings/data/datasources/security-api';
import { FamilyActivityToolbar } from '@/features/user-settings/presentation/components/tabs/family-center/family-activity-toolbar';
import { FamilyActivityStatusStrip } from '@/features/user-settings/presentation/components/tabs/family-center/family-activity-status-strip';
import { FamilyActivityDetail, type CategoryKey } from '@/features/user-settings/presentation/components/tabs/family-center/family-activity-detail';

interface FamilyActivityDashboardProps {
  teens: FamilyConnection[];
  guardians: FamilyConnection[];
  selectedMemberId: string;
  onSelectMemberId: (memberId: string) => void;
  activity: FamilyActivitySummary | null;
  isLoading: boolean;
  days: number;
  onChangeDays: (days: number) => void;
  onRefresh: () => void;
  onOpenControls: (teenId: string) => void;
  onOpenReportModal: () => void;
  onShowGuide: () => void;
}

export function FamilyActivityDashboard({
  teens,
  guardians,
  selectedMemberId,
  onSelectMemberId,
  activity,
  isLoading,
  days,
  onChangeDays,
  onRefresh,
  onOpenControls,
  onOpenReportModal,
  onShowGuide,
}: FamilyActivityDashboardProps) {
  const { t, locale } = useTranslation();
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('friends');

  const totals = activity?.totals;
  const isGuardianViewing = Boolean(activity?.isGuardianView);

  const cards: Array<{
    key: CategoryKey;
    label: string;
    value: string | number;
    hint: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'friends',
      label: t('Teman Baru'),
      value: totals?.newFriendsCount ?? 0,
      hint: t('Ditambahkan atau diterima'),
      icon: <UserPlus className="w-4 h-4 text-primary" />,
    },
    {
      key: 'colonies',
      label: t('Colony Aktif'),
      value: totals?.activeColoniesCount ?? 0,
      hint: t('Bergabung atau mengirim pesan'),
      icon: <Server className="w-4 h-4 text-info-text" />,
    },
    {
      key: 'contacts',
      label: t('Pengguna Dihubungi'),
      value: totals?.messagedOrCalledCount ?? 0,
      hint: t('DM & obrolan grup'),
      icon: <MessageSquare className="w-4 h-4 text-accent-indigo-text" />,
    },
    {
      key: 'calls',
      label: t('Suara & Video'),
      value: `${totals?.voiceVideoMinutes ?? 0} ${t('mnt')}`,
      hint: `${totals?.totalCallsCount ?? 0} ${t('panggilan')}`,
      icon: <Phone className="w-4 h-4 text-success-text" />,
    },
    {
      key: 'purchases',
      label: t('Total Pembelian'),
      value: totals?.totalPurchasesCount ?? 0,
      hint: `Rp ${(totals?.totalSpentIdr ?? 0).toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}`,
      icon: <CreditCard className="w-4 h-4 text-warning-text" />,
    },
    {
      key: 'gifts',
      label: t('Hadiah Diterima'),
      value: totals?.giftsReceivedCount ?? 0,
      hint: t('Dalam periode ini'),
      icon: <Gift className="w-4 h-4 text-accent-pink-text" />,
    },
    {
      key: 'reports',
      label: t('Laporan Dibagikan'),
      value: totals?.sharedReportsCount ?? 0,
      hint: t('Laporan keamanan remaja'),
      icon: <Flag className="w-4 h-4 text-destructive-text" />,
    },
  ];

  return (
    <div className="space-y-5 animate-in fade-in-50 duration-200">
      <FamilyActivityToolbar
        teens={teens}
        guardians={guardians}
        selectedMemberId={selectedMemberId}
        onSelectMemberId={onSelectMemberId}
        days={days}
        onChangeDays={onChangeDays}
        onShowGuide={onShowGuide}
        onRefresh={onRefresh}
        isLoading={isLoading}
      />

      <FamilyActivityStatusStrip
        activity={activity}
        isGuardianViewing={isGuardianViewing}
        onOpenControls={onOpenControls}
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {cards.map((card) => {
          const active = activeCategory === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setActiveCategory(card.key)}
              className={cn(
                'p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1.5',
                active
                  ? 'border-primary bg-primary/10 shadow-xs'
                  : 'border-border bg-card hover:border-foreground/30',
              )}
            >
              <div className="flex items-center justify-between">
                <div className="size-7 rounded-lg bg-muted/50 flex items-center justify-center">
                  {card.icon}
                </div>
                <span className="text-base font-extrabold text-foreground">{card.value}</span>
              </div>
              <div className="text-xs font-bold text-foreground truncate">{card.label}</div>
              <div className="text-xss text-muted-foreground truncate">{card.hint}</div>
            </button>
          );
        })}
      </div>

      <FamilyActivityDetail
        activeCategory={activeCategory}
        activeCategoryLabel={cards.find((c) => c.key === activeCategory)?.label}
        days={days}
        activity={activity}
        isGuardianViewing={isGuardianViewing}
        onOpenReportModal={onOpenReportModal}
      />
    </div>
  );
}
