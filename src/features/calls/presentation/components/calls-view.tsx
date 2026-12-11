import { useState, useMemo } from 'react';
import { Phone, Calendar, X } from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { EmptyState } from '@/shared/ui/empty';
import { ResponsiveSearchBar } from '@/shared/ui/responsive-search-bar';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING, LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { TEXT_STYLES } from '@/core/theme/design-tokens';
import type { CallLogItem, CallsTab } from '@/features/calls/domain/entities/index';
import type { FriendMember } from '@/features/friends/index';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import { useTranslation } from '@/core/i18n/index';
import { CallsSpeedDial } from '@/features/calls/presentation/components/calls-speed-dial';
import { CallsLogItem } from '@/features/calls/presentation/components/calls-log-item';
import { CallsPagination } from '@/features/calls/presentation/components/calls-pagination';

export interface CallsViewProps {
  calls: CallLogItem[];
  friends: FriendMember[];
  colonies?: Colony[];
  onStartCall: (friend: FriendMember, isVideo?: boolean) => void;
  onDeleteCall?: (id: string) => void;
  onOpenSidebar: () => void;
  horizontalPadding?: string;
  verticalPadding?: string;
}

const PAGE_SIZE = 10;

export function CallsView({
  calls,
  friends,
  colonies = [],
  onStartCall,
  onDeleteCall,
  onOpenSidebar,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
}: CallsViewProps) {
  const { t, locale } = useTranslation();
  const [activeTab, setActiveTab] = useState<CallsTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const filteredCalls = useMemo(() => {
    return calls.filter((c) => {
      const matchesSearch =
        c.peerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.hubName && c.hubName.toLowerCase().includes(searchQuery.toLowerCase()));
      if (!matchesSearch) return false;
      if (activeTab === 'missed' && c.type !== 'missed') return false;
      if (filterDate && dayjs(c.timestamp).format('YYYY-MM-DD') !== filterDate) return false;
      return true;
    });
  }, [calls, searchQuery, activeTab, filterDate]);

  const missedCount = useMemo(() => calls.filter((c) => c.type === 'missed').length, [calls]);

  const totalPages = Math.max(1, Math.ceil(filteredCalls.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCalls = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredCalls.slice(start, start + PAGE_SIZE);
  }, [filteredCalls, safePage]);

  const groupedCalls = useMemo(() => {
    const groups: { dateKey: string; title: string; items: CallLogItem[] }[] = [];
    const todayStr = dayjs().format('YYYY-MM-DD');
    const yesterdayStr = dayjs().subtract(1, 'day').format('YYYY-MM-DD');

    paginatedCalls.forEach((call) => {
      const callDate = dayjs(call.timestamp);
      const dateKey = callDate.format('YYYY-MM-DD');

      let title = callDate.locale(locale === 'en' ? 'en' : 'id').format('dddd, DD MMMM YYYY');
      if (dateKey === todayStr) {
        title = t('Hari Ini');
      } else if (dateKey === yesterdayStr) {
        title = t('Kemarin');
      }

      let grp = groups.find((g) => g.dateKey === dateKey);
      if (!grp) {
        grp = { dateKey, title, items: [] };
        groups.push(grp);
      }
      grp.items.push(call);
    });

    return groups;
  }, [paginatedCalls]);

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none">
      <div className={cn('sticky top-0 z-20 h-12 border-b border-sidebar-border flex items-center justify-between shrink-0 bg-background gap-2 overflow-hidden', horizontalPadding)}>
        <SidebarNavToggle onClick={onOpenSidebar} />

        <div className="flex-1 min-w-0 flex items-center gap-1 shrink-0 overflow-x-auto scrollbar-none">
          <button
            onClick={() => {
              setActiveTab('all');
              setCurrentPage(1);
            }}
            className={cn(
              'px-2.5 py-1 rounded-[4px] text-xs font-semibold cursor-pointer transition-colors shrink-0',
              activeTab === 'all'
                ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            {t('Semua')}
          </button>
          <button
            onClick={() => {
              setActiveTab('missed');
              setCurrentPage(1);
            }}
            className={cn(
              'px-2.5 py-1 rounded-[4px] text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 shrink-0',
              activeTab === 'missed'
                ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>{t('Terlewat')}</span>
            {missedCount > 0 && (
              <span className="text-xss font-mono font-bold px-1.5 py-0.2 rounded-full bg-destructive-solid text-destructive-foreground">
                {missedCount}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 bg-muted/40 border border-border rounded-lg px-2 h-8 text-xs shrink-0 focus-within:border-primary transition-colors">
            <Calendar className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <input
              type="date"
              value={filterDate}
              onChange={(e) => {
                setFilterDate(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-transparent text-xs text-foreground outline-hidden cursor-pointer w-24 sm:w-28 [color-scheme:var(--color-scheme,dark)]"
              title={t('Filter tanggal panggilan')}
            />
            {filterDate && (
              <button
                type="button"
                onClick={() => {
                  setFilterDate('');
                  setCurrentPage(1);
                }}
                className="text-muted-foreground hover:text-foreground cursor-pointer p-0.5 rounded hover:bg-muted"
                title={t('Hapus filter tanggal')}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <ResponsiveSearchBar
            value={searchQuery}
            onChange={(val) => {
              setSearchQuery(val);
              setCurrentPage(1);
            }}
            placeholder={t('Cari riwayat...')}
            inputWidth="w-36 sm:w-44 md:w-48"
          />
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0">
        <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, 'space-y-6', verticalPadding)}>
        {friends && friends.length > 0 && (
          <CallsSpeedDial friends={friends} onStartCall={onStartCall} />
        )}

        <div className="space-y-4 w-full">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <h2 className={cn(TEXT_STYLES.SECTION_MUTED, 'flex items-center gap-2')}>
              <span>{t('Riwayat Panggilan Terakhir ({{count}})', { count: filteredCalls.length })}</span>
              {filterDate && (
                <span className="text-xss normal-case font-normal text-primary bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20">
                  {t('Filter: {{date}}', {
                    date: dayjs(filterDate).locale(locale === 'en' ? 'en' : 'id').format('DD MMM YYYY'),
                  })}
                </span>
              )}
            </h2>
            {filteredCalls.length > 0 && (
              <span className="text-2xs text-muted-foreground font-medium">
                {t('Halaman {{page}} dari {{total}}', { page: safePage, total: totalPages })}
              </span>
            )}
          </div>

          {filteredCalls.length === 0 ? (
            <EmptyState
              icon={<Phone className="w-8 h-8 stroke-[1.8] text-primary/80" />}
              title={
                filterDate
                  ? t('Tidak ada panggilan pada tanggal ini')
                  : activeTab === 'missed'
                  ? t('Tidak ada panggilan terlewat')
                  : t('Belum ada riwayat panggilan')
              }
              description={
                filterDate
                  ? t('Coba ganti atau hapus filter tanggal untuk melihat riwayat lainnya.')
                  : t('Mulai obrolan suara atau video dengan teman dari menu Speed Dial.')
              }
            />
          ) : (
            <div className="space-y-5">
              {groupedCalls.map((group) => (
                <div key={group.dateKey} className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                      {group.title}
                    </span>
                    <span className="text-xss text-muted-foreground font-mono">
                      ({group.items.length})
                    </span>
                    <div className="h-px bg-border/60 flex-1 ml-2" />
                  </div>

                  <div className="space-y-2">
                    {group.items.map((call) => (
                      <CallsLogItem
                        key={call.id}
                        call={call}
                        friends={friends}
                        colonies={colonies}
                        onStartCall={onStartCall}
                        onDeleteCall={onDeleteCall}
                      />
                    ))}
                  </div>
                </div>
              ))}

              <CallsPagination
                safePage={safePage}
                totalPages={totalPages}
                pageStart={(safePage - 1) * PAGE_SIZE + 1}
                pageEnd={Math.min(safePage * PAGE_SIZE, filteredCalls.length)}
                totalCalls={filteredCalls.length}
                onPrev={() => setCurrentPage((p) => Math.max(1, p - 1))}
                onNext={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              />
            </div>
          )}
        </div>
        </div>
      </ScrollArea>
    </div>
  );
}
