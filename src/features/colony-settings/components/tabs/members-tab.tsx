import React, { useState, useMemo, useEffect } from 'react';
import { ArrowUpDown, MoreVertical, Plus, Crown, UserX, Ban, Check, Clock } from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsSearchInput,
  SettingsCheckbox,
  SettingsBadge,
  SettingsTableContainer,
  SettingsTable,
  SettingsTableHeader,
  SettingsTableBody,
  SettingsTableRow,
  SettingsTableHead,
  SettingsTableCell,
  SettingsTableEmpty,
  SettingsField,
  SettingsInput,
  SettingsFormDropdown,
} from '@/components/ui/settings-ui';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SmallDialog } from '@/components/ui/small-dialog';
import { CommunityAvatar } from '@/features/chat/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { colonyApi } from '@/chat/chat-api';
import { api } from '@/lib/api';
import { getSocket } from '@/providers/socket-provider';
import { toast } from 'sonner';

function formatMemberDateLabel(iso?: string | null, fallback = '-'): string {
  if (!iso) return fallback;
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return fallback;
  const diffDays = Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Hari ini';
  if (diffDays < 30) return `${diffDays} hari lalu`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} bulan lalu`;
  return new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
import { cn } from '@/lib/utils';
import type {
  Colony,
  ColonyMember,
  CommunityCustomRole,
} from '@/chat/chat-types';

interface MembersTabProps {
  activeColony: Colony;
  currentUser: ColonyMember | null;
  members: ColonyMember[];
  serverRoles?: CommunityCustomRole[];
  onUpdateMembers?: (updater: (prev: ColonyMember[]) => ColonyMember[]) => void;
  onInitiateBan: (member: ColonyMember) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function MembersTab({
  activeColony,
  currentUser,
  members,
  serverRoles = [],
  onUpdateMembers,
  onInitiateBan,
  t,
}: MembersTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<
    'joined_desc' | 'joined_asc' | 'name_asc'
  >('joined_desc');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [isPruning, setIsPruning] = useState(false);
  const [timeoutsMap, setTimeoutsMap] = useState<Record<string, { until: string; reason?: string }>>({});
  const [timeoutTarget, setTimeoutTarget] = useState<ColonyMember | null>(null);
  const [timeoutDurationSec, setTimeoutDurationSec] = useState<string>('300');
  const [timeoutReason, setTimeoutReason] = useState<string>('');
  const [isApplyingTimeout, setIsApplyingTimeout] = useState(false);

  const canModerate = Boolean(
    activeColony?.role === 'owner' ||
    activeColony?.role === 'admin' ||
    currentUser?.role === 'owner' ||
    currentUser?.role === 'admin' ||
    currentUser?.platformRole === 'ADMIN' ||
    (currentUser?.id && activeColony?.ownerId && String(activeColony.ownerId) === String(currentUser.id)),
  );

  useEffect(() => {
    let mounted = true;
    if (canModerate) {
      colonyApi.getTimeouts(activeColony.id).then((list) => {
        if (!mounted) return;
        const next: Record<string, { until: string; reason?: string }> = {};
        for (const item of list || []) {
          if (item?.userId && item?.until) next[item.userId] = { until: item.until, reason: item.reason };
        }
        setTimeoutsMap(next);
      });
    }
    const s = getSocket();
    const onTimeoutUpdated = (payload: any) => {
      if (!payload || payload.hubId !== activeColony.id || !payload.userId) return;
      setTimeoutsMap((prev) => {
        const next = { ...prev };
        if (payload.until) next[payload.userId] = { until: payload.until, reason: payload.reason };
        else delete next[payload.userId];
        return next;
      });
    };
    s.on('COMMUNITY_MEMBER_TIMEOUT_UPDATED', onTimeoutUpdated);
    return () => {
      mounted = false;
      s.off('COMMUNITY_MEMBER_TIMEOUT_UPDATED', onTimeoutUpdated);
    };
  }, [activeColony.id, canModerate]);

  // Filter and sort members
  const filteredMembers = useMemo(() => {
    let list = members.filter((m) => {
      const q = searchQuery.toLowerCase();
      return (
        !q ||
        m.name.toLowerCase().includes(q) ||
        (m.email && m.email.toLowerCase().includes(q)) ||
        m.id.toLowerCase().includes(q)
      );
    });

    if (sortOption === 'name_asc') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortOption === 'joined_asc') {
      list.sort((a, b) => {
        const ta = a.joinedAt ? new Date(a.joinedAt).getTime() : 0;
        const tb = b.joinedAt ? new Date(b.joinedAt).getTime() : 0;
        return ta !== tb ? ta - tb : a.id.localeCompare(b.id);
      });
    } else {
      list.sort((a, b) => {
        const ta = a.joinedAt ? new Date(a.joinedAt).getTime() : 0;
        const tb = b.joinedAt ? new Date(b.joinedAt).getTime() : 0;
        return ta !== tb ? tb - ta : b.id.localeCompare(a.id);
      });
    }

    return list;
  }, [members, searchQuery, sortOption]);

  const toggleSelectAll = () => {
    if (selectedMemberIds.length === filteredMembers.length) {
      setSelectedMemberIds([]);
    } else {
      setSelectedMemberIds(filteredMembers.map((m) => m.id));
    }
  };

  const toggleSelectMember = (id: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handlePrune = async () => {
    try {
      const res = await api.request<{ prunedUserIds?: string[]; prunedIds?: string[]; prunedCount?: number }>(
        'POST',
        `/v1/colony/colonies/${encodeURIComponent(activeColony.id)}/members/prune`,
        { days: 30 },
      );
      const removed = new Set(res?.prunedUserIds || res?.prunedIds || []);
      if (removed.size > 0) {
        onUpdateMembers?.((prev) => prev.filter((item) => !removed.has(item.id)));
      }
      setIsPruning(false);
      toast.success(
        t('Pembersihan selesai: {{count}} anggota tidak aktif dikeluarkan.', { count: res?.prunedCount ?? removed.size }),
      );
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menjalankan pembersihan anggota.'));
    }
  };

  const handleConfirmTimeout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!timeoutTarget) return;
    setIsApplyingTimeout(true);
    try {
      const res = await colonyApi.timeoutMember(activeColony.id, timeoutTarget.id, {
        durationSeconds: Number(timeoutDurationSec || 300),
        reason: timeoutReason.trim() || undefined,
      });
      if (res?.timeout?.until) {
        setTimeoutsMap((prev) => ({
          ...prev,
          [timeoutTarget.id]: { until: res.timeout!.until, reason: res.timeout?.reason },
        }));
      }
      toast.success(t('{{name}} berhasil diberi timeout sementara.', { name: timeoutTarget.name }));
      setTimeoutTarget(null);
      setTimeoutReason('');
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memberikan timeout ke anggota.'));
    } finally {
      setIsApplyingTimeout(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      <SettingsPageHeader
        title={t('Members')}
        description={t('Recent Members')}
        actions={
          <>
            <SettingsSearchInput
              value={searchQuery}
              onValueChange={setSearchQuery}
              placeholder={t('Search by username or id')}
              containerClassName="w-48 sm:w-64"
            />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SettingsButton variant="outline" size="default" className="px-3">
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>{t('Sort')}</span>
                </SettingsButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem
                  onClick={() => setSortOption('joined_desc')}
                  className="text-xs cursor-pointer"
                >
                  {t('Member Since (Newest)')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setSortOption('joined_asc')}
                  className="text-xs cursor-pointer"
                >
                  {t('Member Since (Oldest)')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setSortOption('name_asc')}
                  className="text-xs cursor-pointer"
                >
                  {t('Alphabetical')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <SettingsButton
              variant="destructive"
              size="default"
              onClick={() => setIsPruning(true)}
            >
              {t('Prune')}
            </SettingsButton>
          </>
        }
      />

      {/* Members Table */}
      <SettingsTableContainer
        footer={
          <>
            <span>
              {t('Showing')} {filteredMembers.length} {t('members')}
            </span>
            {selectedMemberIds.length > 0 && (
              <span className="text-xs text-primary font-semibold">
                {selectedMemberIds.length} {t('dipilih')}
              </span>
            )}
          </>
        }
      >
        <SettingsTable>
          <SettingsTableHeader>
            <SettingsTableRow className="hover:bg-transparent">
              <SettingsTableHead className="w-10">
                <SettingsCheckbox
                  checked={
                    filteredMembers.length > 0 &&
                    selectedMemberIds.length === filteredMembers.length
                  }
                  onCheckedChange={toggleSelectAll}
                  aria-label={t('Pilih semua anggota')}
                />
              </SettingsTableHead>
              <SettingsTableHead>{t('Name')}</SettingsTableHead>
              <SettingsTableHead>{t('Member Since')}</SettingsTableHead>
              <SettingsTableHead>{t('Joined Anticeil')}</SettingsTableHead>
              <SettingsTableHead>{t('Join Method')}</SettingsTableHead>
              <SettingsTableHead>{t('Roles')}</SettingsTableHead>
              <SettingsTableHead>{t('Signals')}</SettingsTableHead>
              <SettingsTableHead className="text-right">{t('Actions')}</SettingsTableHead>
            </SettingsTableRow>
          </SettingsTableHeader>
          <SettingsTableBody>
            {filteredMembers.length === 0 ? (
              <SettingsTableEmpty colSpan={8}>
                {t('Tidak ada anggota yang cocok dengan pencarian.')}
              </SettingsTableEmpty>
            ) : (
              filteredMembers.map((m) => {
                const isMe =
                  m.id === currentUser?.id || m.email === currentUser?.email;
                const isSelected = selectedMemberIds.includes(m.id);

                return (
                  <SettingsTableRow
                    key={m.id}
                    className={cn('group', isSelected && 'border-primary/40')}
                  >
                    <SettingsTableCell>
                      <SettingsCheckbox
                        checked={isSelected}
                        onCheckedChange={() => toggleSelectMember(m.id)}
                        aria-label={m.name}
                      />
                    </SettingsTableCell>

                    <SettingsTableCell>
                      <div className="flex items-center gap-3">
                        <CommunityAvatar
                          name={m.name}
                          imageUrl={m.avatar}
                          size={34}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <DisplayNameText
                              name={m.name}
                              userId={m.id}
                              className="font-bold text-foreground text-xs truncate"
                            />
                            {isMe && (
                              <SettingsBadge tone="default" className="text-[9px] py-0 px-1.5">
                                {t('You')}
                              </SettingsBadge>
                            )}
                          </div>
                          <span className="text-[10px] text-muted-foreground block truncate">
                            @{m.name.toLowerCase().replace(/\s+/g, '_')}
                          </span>
                        </div>
                      </div>
                    </SettingsTableCell>

                    <SettingsTableCell className="text-foreground/80">
                      {formatMemberDateLabel(m.joinedAt)}
                    </SettingsTableCell>

                    <SettingsTableCell className="text-foreground/80">
                      {formatMemberDateLabel((m as any).accountCreatedAt || (m as any).created)}
                    </SettingsTableCell>

                    <SettingsTableCell className="text-muted-foreground">
                      {(m as any).joinMethod || t('Invite link')}
                    </SettingsTableCell>

                    <SettingsTableCell>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <SettingsBadge
                          tone={
                            m.role === 'owner'
                              ? 'warning'
                              : m.role === 'admin'
                                ? 'destructive'
                                : m.role === 'moderator'
                                  ? 'primary'
                                  : 'default'
                          }
                        >
                          ● {m.role}
                        </SettingsBadge>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              className="size-5 rounded-full border border-border bg-transparent hover:border-foreground/50 text-muted-foreground hover:text-foreground flex items-center justify-center text-xs transition-colors cursor-pointer"
                              title={t('Ubah peran')}
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="w-40">
                            {Array.from(
                              new Set([
                                'owner',
                                'admin',
                                'moderator',
                                'member',
                                ...serverRoles.map((sr) => sr.name),
                              ]),
                            ).map((r) => (
                              <DropdownMenuItem
                                key={r}
                                onClick={async () => {
                                  try {
                                    await colonyApi.updateMemberRole(activeColony.id, m.id, r);
                                    onUpdateMembers?.((prev) =>
                                      prev.map((item) =>
                                        item.id === m.id
                                          ? { ...item, role: r }
                                          : item,
                                      ),
                                    );
                                    toast.success(
                                      t('Peran {{name}} diubah menjadi {{role}}', { name: m.name, role: r }),
                                    );
                                  } catch (err: any) {
                                    toast.error(err?.message || t('Gagal mengubah peran anggota.'));
                                  }
                                }}
                                className="text-xs capitalize cursor-pointer"
                              >
                                {m.role?.toLowerCase() === r.toLowerCase() && (
                                  <Check className="w-3 h-3 mr-1.5 text-primary" />
                                )}
                                {r}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </SettingsTableCell>

                    <SettingsTableCell>
                      <div className="flex items-center gap-1.5 text-muted-foreground flex-wrap">
                        {m.role === 'owner' && (
                          <span title={t('Owner')}>
                            <Crown className="w-3.5 h-3.5 text-warning" />
                          </span>
                        )}
                        <span
                          className={cn(
                            'size-2 rounded-full border',
                            m.status === 'online'
                              ? 'bg-success border-success'
                              : 'border-muted-foreground/50 bg-transparent',
                          )}
                          title={m.status === 'online' ? t('Online') : t('Offline')}
                        />
                        {timeoutsMap[m.id] && new Date(timeoutsMap[m.id].until).getTime() > Date.now() && (
                          <SettingsBadge tone="warning" className="text-[9px] py-0 px-1.5">
                            <Clock className="w-2.5 h-2.5 mr-1 inline" />
                            {t('Timeout')}
                          </SettingsBadge>
                        )}
                      </div>
                    </SettingsTableCell>

                    <SettingsTableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <SettingsButton
                            variant="ghost"
                            size="icon-sm"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </SettingsButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuItem
                            onClick={async () => {
                              const newNick = prompt(
                                t('Masukkan nama panggilan baru:'),
                                (m as any).nickname || m.name,
                              );
                              if (newNick && newNick.trim()) {
                                const trimmed = newNick.trim();
                                try {
                                  await api.put(
                                    `/v1/colonies/${encodeURIComponent(activeColony.id)}/members/${encodeURIComponent(m.id)}/nickname`,
                                    { nickname: trimmed },
                                  );
                                  onUpdateMembers?.((prev) =>
                                    prev.map((item) =>
                                      item.id === m.id
                                        ? { ...item, name: trimmed, nickname: trimmed }
                                        : item,
                                    ),
                                  );
                                  toast.success(t('Nama panggilan diperbarui!'));
                                } catch (err: any) {
                                  toast.error(err?.message || t('Gagal memperbarui nama panggilan'));
                                }
                              }
                            }}
                            className="text-xs cursor-pointer"
                          >
                            {t('Change Nickname')}
                          </DropdownMenuItem>
                          {!isMe && m.role !== 'owner' && (
                            <>
                              <DropdownMenuSeparator />
                              {timeoutsMap[m.id] && new Date(timeoutsMap[m.id].until).getTime() > Date.now() ? (
                                <DropdownMenuItem
                                  onClick={async () => {
                                    try {
                                      await colonyApi.removeMemberTimeout(activeColony.id, m.id);
                                      setTimeoutsMap((prev) => {
                                        const next = { ...prev };
                                        delete next[m.id];
                                        return next;
                                      });
                                      toast.success(t('Timeout untuk {{name}} dicabut.', { name: m.name }));
                                    } catch (err: any) {
                                      toast.error(err?.message || t('Gagal mencabut timeout.'));
                                    }
                                  }}
                                  className="text-xs text-primary cursor-pointer"
                                >
                                  <Clock className="w-3.5 h-3.5 mr-1.5" />
                                  {t('Cabut Timeout')}
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  onClick={() => {
                                    setTimeoutTarget(m);
                                    setTimeoutDurationSec('300');
                                    setTimeoutReason('');
                                  }}
                                  className="text-xs text-warning-text cursor-pointer"
                                >
                                  <Clock className="w-3.5 h-3.5 mr-1.5" />
                                  {t('Timeout')} {m.name}
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem
                                onClick={async () => {
                                  try {
                                    await colonyApi.kickMember(activeColony.id, m.id);
                                    onUpdateMembers?.((prev) =>
                                      prev.filter((item) => item.id !== m.id),
                                    );
                                    toast.success(
                                      t('{{name}} telah dikeluarkan dari colony.', { name: m.name }),
                                    );
                                  } catch (err: any) {
                                    toast.error(err?.message || t('Gagal mengeluarkan anggota'));
                                  }
                                }}
                                className="text-xs text-warning cursor-pointer"
                              >
                                <UserX className="w-3.5 h-3.5 mr-1.5" />
                                {t('Kick')} {m.name}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => onInitiateBan(m)}
                                className="text-xs text-destructive hover:text-destructive cursor-pointer"
                              >
                                <Ban className="w-3.5 h-3.5 mr-1.5" />
                                {t('Ban')} {m.name}
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </SettingsTableCell>
                  </SettingsTableRow>
                );
              })
            )}
          </SettingsTableBody>
        </SettingsTable>
      </SettingsTableContainer>

      {/* Prune Confirmation Dialog (SmallDialog Template) */}
      <SmallDialog
        open={isPruning}
        onOpenChange={setIsPruning}
        title={t('Prune Inactive Members')}
        titleClassName="text-base font-bold text-foreground"
        description={t(
          'Members who have not been seen for 7 or 30 days and have no roles assigned will be kicked from the colony.',
        )}
        confirmLabel={t('Prune Members')}
        cancelLabel={t('Cancel')}
        variant="destructive"
        onConfirm={handlePrune}
        onClose={() => setIsPruning(false)}
      />

      {/* Timeout Member Dialog */}
      <Dialog open={Boolean(timeoutTarget)} onOpenChange={(open) => !open && setTimeoutTarget(null)}>
        <DialogContent size="sm" className="bg-background border-border text-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-warning-text">
              <Clock className="w-4 h-4" />
              <span>{t('Timeout Anggota')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {t('Anggota yang di-timeout tidak dapat mengirim pesan, membalas thread, bereaksi, atau berbicara di saluran suara.')}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmTimeout} className="space-y-4 pt-1">
            <SettingsFormDropdown
              label={t('Durasi Timeout')}
              value={timeoutDurationSec}
              onChange={setTimeoutDurationSec}
              options={[
                { value: '60', label: t('60 detik') },
                { value: '300', label: t('5 menit') },
                { value: '600', label: t('10 menit') },
                { value: '3600', label: t('1 jam') },
                { value: '86400', label: t('1 hari') },
                { value: '604800', label: t('1 minggu') },
              ]}
            />
            <SettingsField label={t('Alasan (Opsional)')}>
              <SettingsInput
                value={timeoutReason}
                onChange={(e) => setTimeoutReason(e.target.value)}
                placeholder={t('cth: Spam di saluran teks')}
              />
            </SettingsField>
            <DialogFooter className="gap-2">
              <SettingsButton variant="ghost" onClick={() => setTimeoutTarget(null)}>
                {t('Batal')}
              </SettingsButton>
              <SettingsButton type="submit" variant="primary" disabled={isApplyingTimeout}>
                {isApplyingTimeout ? t('Menerapkan...') : t('Terapkan Timeout')}
              </SettingsButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
