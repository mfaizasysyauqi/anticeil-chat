import React, { useState } from 'react';
import {
  UserPlus,
  Server,
  MessageSquare,
  Phone,
  CreditCard,
  Gift,
  Flag,
  RefreshCw,
  Shield,
  Sliders,
  Info,
  Clock,
  Coins,
  Plus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn, formatUsername } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import type { FamilyActivitySummary, FamilyConnection } from '../../../api/security-api';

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

type CategoryKey =
  | 'friends'
  | 'colonies'
  | 'contacts'
  | 'calls'
  | 'purchases'
  | 'gifts'
  | 'reports';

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
  const spendingCap = activity?.activeRestrictions?.spendingCap;
  const spentPct =
    spendingCap?.enabled && spendingCap.monthlyCapIdr && spendingCap.monthlyCapIdr > 0
      ? Math.min(100, Math.round((spendingCap.monthlySpentIdr / spendingCap.monthlyCapIdr) * 100))
      : 0;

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

  const formatDateTime = (iso?: string | null) => {
    if (!iso) return '-';
    try {
      return new Date(iso).toLocaleDateString(locale === 'en' ? 'en-US' : 'id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in-50 duration-200">
      {/* Header Toolbar: Member Switcher + Timeframe + Guide/Refresh */}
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
                  <span className="size-5 rounded-full bg-primary/20 text-primary text-[10px] font-bold flex items-center justify-center">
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
                'px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors',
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
            className="h-7 px-2.5 text-[11px] gap-1 cursor-pointer"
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
            className="h-7 px-2.5 text-[11px] gap-1 cursor-pointer"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isLoading && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {/* Transparency & Safeguards Status Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-3.5 rounded-xl border border-success/30 bg-success/10 flex items-start gap-3">
          <Shield className="w-4 h-4 text-success-text shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-success-text">
              {t('Privasi Pesan & Berbagi Transparan')}
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              {activity?.transparentNotice ||
                t('Wali dan remaja melihat ringkasan yang persis sama. Isi pesan chat, voice, dan video call tidak pernah ditampilkan.')}
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-border bg-card flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Coins className="w-4 h-4 text-warning-text" />
              <span>{t('Pengawasan Batas Waktu & Belanja')}</span>
            </div>
            {isGuardianViewing && activity?.member?.id && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onOpenControls(activity.member.id)}
                className="h-6 px-2 text-[10px] font-semibold gap-1 cursor-pointer"
              >
                <Sliders className="w-3 h-3" />
                <span>{t('Atur Kontrol')}</span>
              </Button>
            )}
          </div>

          <div className="space-y-1.5 text-[11px] text-muted-foreground">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {t('Waktu Layar Hari Ini')}
              </span>
              <span className="font-semibold text-foreground">
                {activity?.activeRestrictions?.dailyLimitMinutes
                  ? `${activity.activeRestrictions.usedMinutesToday} / ${activity.activeRestrictions.dailyLimitMinutes} ${t('mnt')}`
                  : `${activity?.activeRestrictions?.usedMinutesToday ?? 0} ${t('mnt')} (${t('Tidak dibatasi')})`}
              </span>
            </div>

            {spendingCap?.enabled && spendingCap.monthlyCapIdr ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span>{t('Belanja Bulan Ini (Shop/Hadiah)')}</span>
                  <span className="font-semibold text-foreground">
                    Rp {spendingCap.monthlySpentIdr.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')} / Rp{' '}
                    {spendingCap.monthlyCapIdr.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      spentPct >= 100
                        ? 'bg-destructive'
                        : spentPct >= 75
                        ? 'bg-warning'
                        : 'bg-success',
                    )}
                    style={{ width: `${spentPct}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <span>{t('Batas Belanja Bulanan')}</span>
                <span className="text-muted-foreground">{t('Tidak aktif')}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 7 Discord Activity Category Summary Cards */}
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
              <div className="text-[10px] text-muted-foreground truncate">{card.hint}</div>
            </button>
          );
        })}
      </div>

      {/* Drill-down Detail List for Selected Category */}
      <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="px-4 py-3 border-b border-border/60 flex items-center justify-between gap-2 bg-muted/20">
          <div className="text-xs font-bold text-foreground">
            {cards.find((c) => c.key === activeCategory)?.label} ({days} {t('Hari Terakhir')})
          </div>
          {activeCategory === 'reports' && !isGuardianViewing && (
            <Button
              type="button"
              size="sm"
              variant="teal"
              onClick={onOpenReportModal}
              className="h-7 px-2.5 text-[11px] font-bold gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>{t('Bagikan Laporan Keamanan')}</span>
            </Button>
          )}
        </div>

        <div className="divide-y divide-border/50 max-h-72 overflow-y-auto custom-scrollbar">
          {activeCategory === 'friends' &&
            ((activity?.newFriends.length ?? 0) === 0 ? (
              <EmptyDetail label={t('Belum ada teman baru yang ditambahkan dalam periode ini.')} />
            ) : (
              activity!.newFriends.map((f) => (
                <div key={f.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarChip name={f.name} avatarUrl={f.avatarUrl} />
                    <div className="min-w-0">
                      <div className="font-bold text-foreground truncate">{f.name}</div>
                      {f.username && (
                        <div className="text-[11px] text-muted-foreground truncate">{formatUsername(f.username)}</div>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] text-muted-foreground shrink-0">
                    {formatDateTime(f.addedAt)}
                  </span>
                </div>
              ))
            ))}

          {activeCategory === 'colonies' &&
            ((activity?.colonies.length ?? 0) === 0 ? (
              <EmptyDetail label={t('Belum bergabung dengan colony komunitas apa pun.')} />
            ) : (
              activity!.colonies.map((c) => (
                <div key={c.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="size-8 rounded-[10px] bg-secondary border border-border flex items-center justify-center font-bold text-[11px] overflow-hidden shrink-0">
                      {c.iconUrl ? (
                        <img src={c.iconUrl} alt={c.name} className="w-full h-full object-cover" />
                      ) : (
                        <span>{c.initials}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-foreground truncate">{c.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {c.membersCount} {t('anggota')} • {c.recentMessageCount} {t('pesan di periode ini')}
                      </div>
                    </div>
                  </div>
                  {c.isRecentJoin && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-success/15 text-success-text font-semibold shrink-0">
                      {t('Baru Bergabung')}
                    </span>
                  )}
                </div>
              ))
            ))}

          {activeCategory === 'contacts' &&
            ((activity?.messagedOrCalled.length ?? 0) === 0 ? (
              <EmptyDetail label={t('Belum ada interaksi pesan langsung atau panggilan di periode ini.')} />
            ) : (
              activity!.messagedOrCalled.map((p) => (
                <div key={p.peerId} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarChip name={p.name} avatarUrl={p.avatarUrl} />
                    <div className="min-w-0">
                      <div className="font-bold text-foreground truncate">{p.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {p.messageCount} {t('pesan')} • {p.callCount} {t('panggilan')} ({p.callMinutes} {t('mnt')})
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] text-muted-foreground shrink-0">
                    {formatDateTime(p.lastInteractionAt)}
                  </span>
                </div>
              ))
            ))}

          {activeCategory === 'calls' && (
            <div className="p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/60">
                <span className="text-muted-foreground">{t('Panggilan Pesan Langsung & Grup')}</span>
                <span className="font-bold text-foreground">{totals?.dmVoiceMinutes ?? 0} {t('menit')}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/60">
                <span className="text-muted-foreground">{t('Saluran Suara & Video Colony')}</span>
                <span className="font-bold text-foreground">{totals?.colonyVoiceMinutes ?? 0} {t('menit')}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-primary/10 border border-primary/20">
                <span className="font-semibold text-foreground">{t('Total Keseluruhan')}</span>
                <span className="font-extrabold text-primary">
                  {totals?.voiceVideoMinutes ?? 0} {t('menit')} ({totals?.totalCallsCount ?? 0} {t('sesi')})
                </span>
              </div>
            </div>
          )}

          {activeCategory === 'purchases' &&
            ((activity?.purchases.length ?? 0) === 0 ? (
              <EmptyDetail label={t('Tidak ada transaksi pembelian di periode ini.')} />
            ) : (
              activity!.purchases.map((p) => (
                <div key={p.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-foreground truncate">{p.title}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {formatDateTime(p.purchasedAt)} • {p.isSubscription ? t('Langganan') : t('Toko / Hadiah')}
                    </div>
                  </div>
                  <span className="font-bold text-foreground shrink-0">
                    {p.currency === 'DEW' ? `${p.amount} Dew` : `Rp ${p.amount.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}`}
                  </span>
                </div>
              ))
            ))}

          {activeCategory === 'gifts' &&
            ((activity?.giftsReceived.length ?? 0) === 0 ? (
              <EmptyDetail label={t('Tidak ada hadiah diterima dalam periode ini.')} />
            ) : (
              activity!.giftsReceived.map((g) => (
                <div key={g.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-foreground truncate">{g.title}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {t('Dari')}: {g.senderName}
                    </div>
                  </div>
                  <span className="text-[11px] text-muted-foreground shrink-0">
                    {formatDateTime(g.receivedAt)}
                  </span>
                </div>
              ))
            ))}

          {activeCategory === 'reports' &&
            ((activity?.sharedReports.length ?? 0) === 0 ? (
              <EmptyDetail label={t('Belum ada laporan keamanan yang dibagikan ke Wali.')} />
            ) : (
              activity!.sharedReports.map((r) => (
                <div key={r.id} className="p-3.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-foreground">{r.targetSummary}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-destructive/15 text-destructive-text font-semibold uppercase">
                      {r.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">{r.reason}</p>
                  <div className="text-[10px] text-muted-foreground/70">{formatDateTime(r.createdAt)}</div>
                </div>
              ))
            ))}
        </div>
      </div>
    </div>
  );
}

function AvatarChip({ name, avatarUrl }: { name: string; avatarUrl?: string | null }) {
  return (
    <div className="size-8 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center text-[11px] font-bold text-primary overflow-hidden shrink-0">
      {avatarUrl ? (
        <img src={avatarUrl} alt={name} className="w-full h-full object-cover" />
      ) : (
        <span>{name.replace('@', '').slice(0, 2).toUpperCase()}</span>
      )}
    </div>
  );
}

function EmptyDetail({ label }: { label: string }) {
  return <div className="py-10 px-4 text-center text-xs text-muted-foreground">{label}</div>;
}
