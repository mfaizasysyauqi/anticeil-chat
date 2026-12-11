import React, { useState, useMemo, useEffect } from 'react';
import { ArrowUpDown } from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsSearchInput,
  SettingsCheckbox,
  SettingsTableContainer,
  SettingsTable,
  SettingsTableHeader,
  SettingsTableBody,
  SettingsTableRow,
  SettingsTableHead,
  SettingsTableEmpty,
} from '@/shared/ui/settings-ui';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { SmallDialog } from '@/shared/ui/small-dialog';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
import { api } from '@/core/network/api';
import { getSocket } from '@/core/providers/socket-provider';
import { toast } from 'sonner';
import type {
  Colony,
  ColonyMember,
  CommunityCustomRole,
} from '@/features/chat/domain/entities/chat-types';
import { MemberTableRow } from '@/features/colony-settings/presentation/components/tabs/members/member-table-row';
import { MemberTimeoutDialog } from '@/features/colony-settings/presentation/components/tabs/members/member-timeout-dialog';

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
              filteredMembers.map((m) => (
                <MemberTableRow
                  key={m.id}
                  m={m}
                  currentUser={currentUser}
                  activeColonyId={activeColony.id}
                  isSelected={selectedMemberIds.includes(m.id)}
                  onToggleSelect={toggleSelectMember}
                  serverRoles={serverRoles}
                  timeoutsMap={timeoutsMap}
                  setTimeoutsMap={setTimeoutsMap}
                  setTimeoutTarget={setTimeoutTarget}
                  setTimeoutDurationSec={setTimeoutDurationSec}
                  setTimeoutReason={setTimeoutReason}
                  onUpdateMembers={onUpdateMembers}
                  onInitiateBan={onInitiateBan}
                  t={t}
                />
              ))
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

      <MemberTimeoutDialog
        open={Boolean(timeoutTarget)}
        onClose={() => setTimeoutTarget(null)}
        onSubmit={handleConfirmTimeout}
        timeoutDurationSec={timeoutDurationSec}
        setTimeoutDurationSec={setTimeoutDurationSec}
        timeoutReason={timeoutReason}
        setTimeoutReason={setTimeoutReason}
        isApplyingTimeout={isApplyingTimeout}
        t={t}
      />
    </div>
  );
}
