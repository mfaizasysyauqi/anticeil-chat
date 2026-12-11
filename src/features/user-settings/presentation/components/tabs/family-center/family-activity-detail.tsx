import { Plus } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { formatUsername } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { FamilyActivitySummary } from '@/features/user-settings/data/datasources/security-api';

export type CategoryKey =
  | 'friends'
  | 'colonies'
  | 'contacts'
  | 'calls'
  | 'purchases'
  | 'gifts'
  | 'reports';

interface FamilyActivityDetailProps {
  activeCategory: CategoryKey;
  activeCategoryLabel?: string;
  days: number;
  activity: FamilyActivitySummary | null;
  isGuardianViewing: boolean;
  onOpenReportModal: () => void;
}

export function FamilyActivityDetail({
  activeCategory,
  activeCategoryLabel,
  days,
  activity,
  isGuardianViewing,
  onOpenReportModal,
}: FamilyActivityDetailProps) {
  const { t, locale } = useTranslation();
  const totals = activity?.totals;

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
    <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
      <div className="px-4 py-3 border-b border-border/60 flex items-center justify-between gap-2 bg-muted/20">
        <div className="text-xs font-bold text-foreground">
          {activeCategoryLabel} ({days} {t('Hari Terakhir')})
        </div>
        {activeCategory === 'reports' && !isGuardianViewing && (
          <Button
            type="button"
            size="sm"
            variant="teal"
            onClick={onOpenReportModal}
            className="h-7 px-2.5 text-2xs font-bold gap-1 cursor-pointer"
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
                      <div className="text-2xs text-muted-foreground truncate">{formatUsername(f.username)}</div>
                    )}
                  </div>
                </div>
                <span className="text-2xs text-muted-foreground shrink-0">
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
                  <div className="size-8 rounded-[10px] bg-secondary border border-border flex items-center justify-center font-bold text-2xs overflow-hidden shrink-0">
                    {c.iconUrl ? (
                      <img src={c.iconUrl} alt={c.name} className="w-full h-full object-cover" />
                    ) : (
                      <span>{c.initials}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-foreground truncate">{c.name}</div>
                    <div className="text-2xs text-muted-foreground">
                      {c.membersCount} {t('anggota')} • {c.recentMessageCount} {t('pesan di periode ini')}
                    </div>
                  </div>
                </div>
                {c.isRecentJoin && (
                  <span className="text-xss px-2 py-0.5 rounded-full bg-success/15 text-success-text font-semibold shrink-0">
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
                    <div className="text-2xs text-muted-foreground">
                      {p.messageCount} {t('pesan')} • {p.callCount} {t('panggilan')} ({p.callMinutes} {t('mnt')})
                    </div>
                  </div>
                </div>
                <span className="text-2xs text-muted-foreground shrink-0">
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
                  <div className="text-2xs text-muted-foreground">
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
                  <div className="text-2xs text-muted-foreground">
                    {t('Dari')}: {g.senderName}
                  </div>
                </div>
                <span className="text-2xs text-muted-foreground shrink-0">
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
                  <span className="text-xss px-2 py-0.5 rounded-full bg-destructive/15 text-destructive-text font-semibold uppercase">
                    {r.category}
                  </span>
                </div>
                <p className="text-2xs text-muted-foreground">{r.reason}</p>
                <div className="text-xss text-muted-foreground/70">{formatDateTime(r.createdAt)}</div>
              </div>
            ))
          ))}
      </div>
    </div>
  );
}

function AvatarChip({ name, avatarUrl }: { name: string; avatarUrl?: string | null }) {
  return (
    <div className="size-8 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center text-2xs font-bold text-primary overflow-hidden shrink-0">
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
