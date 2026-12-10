import { useState, useMemo } from 'react';
import { Phone, PhoneCall, PhoneIncoming, PhoneOutgoing, PhoneMissed, Video, Users, Volume2, User, Calendar, X, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty';
import { ResponsiveSearchBar } from '@/components/ui/responsive-search-bar';
import { SidebarNavToggle } from '@/components/ui/sidebar-nav-toggle';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING, LAYOUT_PAGE_SPACING, TEXT_STYLES } from '@/lib/layout-constants';
import { CommunityAvatar } from '@/features/chat/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { getColonyInitials } from '@/features/colonies/components/colony-icon';
import type { CallLogItem, CallsTab } from '../types';
import type { FriendMember } from '@/features/friends';
import type { Colony } from '@/chat/chat-types';
import { useTranslation } from '@/core/i18n';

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

  // Filtered Calls based on Tab, Search Query, and Date Filter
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

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredCalls.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCalls = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredCalls.slice(start, start + PAGE_SIZE);
  }, [filteredCalls, safePage]);

  // Group paginated calls by date sections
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
      {/* ── Discord Style Single App Bar (h-12) ─────────────────────────── */}
      <div className={cn('sticky top-0 z-20 h-12 border-b border-sidebar-border flex items-center justify-between shrink-0 bg-background gap-2 overflow-hidden', horizontalPadding)}>
        <SidebarNavToggle onClick={onOpenSidebar} />

        {/* Filter Tabs */}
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
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-destructive-solid text-destructive-foreground">
                {missedCount}
              </span>
            )}
          </button>
        </div>

        {/* Actions: Date Filter & Search Input */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Date Picker Filter */}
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

      {/* ── Main Content Area ─────────────────────────────────────── */}
      <ScrollArea className="flex-1 min-h-0">
        <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, 'space-y-6', verticalPadding)}>
        {/* Speed Dial / Kontak Cepat Section */}
        {friends && friends.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className={cn(TEXT_STYLES.SECTION_MUTED, 'flex items-center gap-1.5')}>
                <Users className="w-3.5 h-3.5 text-primary" />
                <span>{t('Panggilan Cepat (Speed Dial)')}</span>
              </h2>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-2 custom-scrollbar">
              {friends.slice(0, 8).map((f) => (
                <div
                  key={f.id}
                  className="w-36 p-3 rounded-xl border border-border bg-card flex flex-col items-center text-center gap-2 shrink-0 hover:border-primary/40 transition-all shadow-xs group"
                >
                  <div className="relative">
                    <div className="size-11 rounded-[14px] bg-sidebar-accent border border-sidebar-border flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                      <CommunityAvatar
                        name={f.name}
                        imageUrl={f.imageUrl || f.avatar}
                        size={44}
                        className="rounded-[14px]"
                        variant="squircle"
                      />
                    </div>
                    <span
                      className={cn(
                        'absolute bottom-0 right-0 size-3 rounded-full border-2 border-card',
                        f.status === 'online'
                          ? 'bg-status-online'
                          : f.status === 'idle'
                          ? 'bg-status-idle'
                          : f.status === 'dnd'
                          ? 'bg-status-dnd'
                          : 'bg-status-offline'
                      )}
                    />
                  </div>

                  <div className="w-full">
                    <DisplayNameText name={f.name} userId={f.id} className="text-xs font-bold text-foreground truncate block" />
                    <span className="text-[10px] text-muted-foreground truncate block capitalize">
                      {f.status || t('Offline')}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 w-full pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onStartCall(f, false)}
                      className="flex-1 h-7 px-0 text-[11px] gap-1 cursor-pointer hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all"
                      title={t('Panggilan Suara')}
                    >
                      <Phone className="w-3 h-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onStartCall(f, true)}
                      className="flex-1 h-7 px-0 text-[11px] gap-1 cursor-pointer hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all"
                      title={t('Panggilan Video')}
                    >
                      <Video className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Call Logs Section */}
        <div className="space-y-4 w-full">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <h2 className={cn(TEXT_STYLES.SECTION_MUTED, 'flex items-center gap-2')}>
              <span>{t('Riwayat Panggilan Terakhir ({{count}})', { count: filteredCalls.length })}</span>
              {filterDate && (
                <span className="text-[10px] normal-case font-normal text-primary bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20">
                  {t('Filter: {{date}}', {
                    date: dayjs(filterDate).locale(locale === 'en' ? 'en' : 'id').format('DD MMM YYYY'),
                  })}
                </span>
              )}
            </h2>
            {filteredCalls.length > 0 && (
              <span className="text-[11px] text-muted-foreground font-medium">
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
                  {/* Date Section Header */}
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                      {group.title}
                    </span>
                    <span className="text-[10px] text-muted-foreground font-mono">
                      ({group.items.length})
                    </span>
                    <div className="h-px bg-border/60 flex-1 ml-2" />
                  </div>

                  {/* Call Items in this Date Section */}
                  <div className="space-y-2">
                    {group.items.map((call) => {
                      // Determine whether this is a Colony voice channel or Friend DM call
                      const isExplicitColony = Boolean(call.hubName || call.colonyId);
                      const isGeneralVoiceName =
                        call.peerName.toLowerCase().includes('voice') ||
                        call.peerName.toLowerCase() === 'general' ||
                        call.peerName.toLowerCase().startsWith('voice-');

                      const friendMatch = friends.find(
                        (f) =>
                          f.id === call.peerId ||
                          (!isGeneralVoiceName && f.name.toLowerCase() === call.peerName.toLowerCase())
                      );

                      // Match peer from any colony member list if not in friends
                      const colonyMemberMatch = !friendMatch
                        ? colonies
                            .flatMap((c: any) => c.members || [])
                            .find(
                              (m: any) =>
                                m.id === call.peerId ||
                                (!isGeneralVoiceName && m.name?.toLowerCase() === call.peerName.toLowerCase())
                            )
                        : null;

                      const isColonyCall = isExplicitColony || (!friendMatch && !colonyMemberMatch && isGeneralVoiceName) || (!friendMatch && !colonyMemberMatch && !call.isDm);

                      // Find matching hub if it's a colony call
                      const matchedHub =
                        colonies.find(
                          (h) =>
                            (call.colonyId && h.id === call.colonyId) ||
                            (call.hubName && h.name.toLowerCase() === call.hubName.toLowerCase()) ||
                            (h.id === call.peerId && h.id !== 'anticeil')
                        ) || (colonies.find((h) => h.id !== 'anticeil'));

                      const colonyName = call.hubName || (matchedHub?.id !== 'anticeil' ? matchedHub?.name : null) || 'Colony Komunitas';
                      const rawColonyIcon = call.hubIcon || (matchedHub?.id !== 'anticeil' ? matchedHub?.iconUrl : null) || null;
                      const colonyIcon = rawColonyIcon && !rawColonyIcon.includes('logo.png') && !rawColonyIcon.includes('logo.svg') ? rawColonyIcon : null;

                      const rawPeerAvatar =
                        friendMatch?.imageUrl ||
                        friendMatch?.avatar ||
                        colonyMemberMatch?.avatar ||
                        colonyMemberMatch?.imageUrl ||
                        call.peerAvatar;
                      const validPeerAvatar =
                        rawPeerAvatar && !rawPeerAvatar.includes('logo.png') && !rawPeerAvatar.includes('logo.svg')
                          ? rawPeerAvatar
                          : null;

                      const displayName = isColonyCall
                        ? call.peerName
                        : friendMatch?.name || colonyMemberMatch?.name || call.peerName;

                      const avatarName = isColonyCall ? colonyName : displayName;
                      const avatarUrl = isColonyCall ? colonyIcon : validPeerAvatar;

                      return (
                        <div
                          key={call.id}
                          className="p-3.5 rounded-xl border border-border bg-card hover:bg-muted/30 transition-all flex items-center justify-between gap-3 shadow-xs"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="relative shrink-0">
                              {isColonyCall ? (
                                <div className="size-10 rounded-[14px] bg-sidebar-accent border border-sidebar-border flex items-center justify-center shrink-0 overflow-hidden shadow-2xs font-bold text-xs text-foreground uppercase tracking-wide">
                                  {colonyIcon ? (
                                    <img
                                      src={colonyIcon}
                                      alt={colonyName}
                                      className="size-10 object-cover rounded-[14px]"
                                    />
                                  ) : (
                                    <span>{getColonyInitials(colonyName || call.peerName)}</span>
                                  )}
                                </div>
                              ) : (
                                <div className="size-10 rounded-[14px] bg-sidebar-accent border border-sidebar-border flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                                  <CommunityAvatar
                                    name={avatarName}
                                    imageUrl={avatarUrl}
                                    size={40}
                                    className="rounded-[14px]"
                                    variant="squircle"
                                  />
                                </div>
                              )}
                              <span
                                className={cn(
                                  'absolute -bottom-1 -right-1 size-5 rounded-full flex items-center justify-center border-2 border-card',
                                  call.type === 'missed'
                                    ? 'bg-destructive/20 text-destructive-text'
                                    : call.type === 'incoming'
                                    ? 'bg-success/20 text-success-text'
                                    : 'bg-info/20 text-info-text'
                                )}
                              >
                                {call.type === 'missed' ? (
                                  <PhoneMissed className="w-2.5 h-2.5" />
                                ) : call.type === 'incoming' ? (
                                  <PhoneIncoming className="w-2.5 h-2.5" />
                                ) : (
                                  <PhoneOutgoing className="w-2.5 h-2.5" />
                                )}
                              </span>
                            </div>

                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                {isColonyCall && (
                                  <Volume2 className="w-3.5 h-3.5 text-primary shrink-0" />
                                )}
                                <DisplayNameText
                                  as="h3"
                                  name={displayName}
                                  userId={friendMatch?.id || colonyMemberMatch?.id || call.peerId}
                                  className={cn(
                                    'text-sm font-bold text-foreground truncate',
                                    call.type === 'missed' && 'text-destructive-text'
                                  )}
                                />

                                {/* Clear Badge identifying Colony vs Friend */}
                                {isColonyCall ? (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sidebar-accent text-foreground border border-sidebar-border flex items-center gap-1.5 shrink-0">
                                    <div className="size-3.5 rounded-[4px] bg-sidebar-accent border border-sidebar-border/40 flex items-center justify-center shrink-0 overflow-hidden text-[8px] font-bold">
                                      {colonyIcon ? (
                                        <img src={colonyIcon} alt={colonyName} className="size-3.5 object-cover rounded-[4px]" />
                                      ) : (
                                        <span>{getColonyInitials(colonyName || call.peerName)}</span>
                                      )}
                                    </div>
                                    <span className="truncate max-w-[120px]">{colonyName}</span>
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border flex items-center gap-1 shrink-0">
                                    <User className="w-3 h-3 text-primary" />
                                    <span>{t('DM Langsung')}</span>
                                  </span>
                                )}

                                {call.isVideo && (
                                  <span className="text-[10px] text-info-text font-semibold px-1.5 py-0.2 rounded bg-info/10 flex items-center gap-1 shrink-0">
                                    <Video className="w-2.5 h-2.5" /> {t('Video')}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <span>{dayjs(call.timestamp).locale(locale === 'en' ? 'en' : 'id').format('DD MMM YYYY, HH:mm')}</span>
                                {call.duration && (
                                  <>
                                    <span>•</span>
                                    <span className="font-mono">{call.duration}</span>
                                  </>
                                )}
                                <span className="text-muted-foreground/70 hidden sm:inline">
                                  •{' '}
                                  {isColonyCall
                                    ? t('Voice Channel {{name}}', { name: colonyName })
                                    : t('Panggilan Suara Teman')}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              size="sm"
                              onClick={() => {
                                if (isColonyCall) {
                                  onStartCall(
                                    {
                                      id: call.peerId,
                                      name: displayName,
                                      avatar: avatarUrl,
                                    } as any,
                                    call.isVideo
                                  );
                                } else {
                                  onStartCall(
                                    (friendMatch || {
                                      id: call.peerId,
                                      name: displayName,
                                      avatar: avatarUrl,
                                    }) as any,
                                    call.isVideo
                                  );
                                }
                              }}
                              className="h-8 gap-1.5 text-xs font-bold cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs transition-all"
                            >
                              <PhoneCall className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">{t('Panggil Balik')}</span>
                            </Button>
                            {onDeleteCall && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => onDeleteCall(call.id)}
                                className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                                title={t('Hapus riwayat panggilan')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Pagination Bar */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-4 border-t border-border/60 text-xs">
                  <span className="text-muted-foreground text-[11px]">
                    {t('Menampilkan {{start}}-{{end}} dari {{total}} panggilan', {
                      start: (safePage - 1) * PAGE_SIZE + 1,
                      end: Math.min(safePage * PAGE_SIZE, filteredCalls.length),
                      total: filteredCalls.length,
                    })}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="h-7 px-2.5 text-xs gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t('Sebelumnya')}</span>
                    </Button>
                    <span className="px-2 text-xs font-semibold text-foreground font-mono">
                      {safePage} / {totalPages}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="h-7 px-2.5 text-xs gap-1 cursor-pointer"
                    >
                      <span className="hidden sm:inline">{t('Berikutnya')}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        </div>
      </ScrollArea>
    </div>
  );
}
