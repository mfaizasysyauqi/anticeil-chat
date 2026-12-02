import React, { useState, useMemo } from 'react';
import {
  ArrowUpDown,
  MoreVertical,
  Plus,
  Crown,
  Trash2,
  UserX,
  Ban,
  Check,
} from 'lucide-react';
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
} from '@/components/ui/settings-ui';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SmallDialog } from '@/components/ui/small-dialog';
import { CommunityAvatar } from '@/chat/chat-avatar';
import { colonyApi } from '@/chat/chat-api';
import { toast } from 'sonner';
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
  t: (key: string) => string;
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
    } else {
      // Default: recent members first
      list.sort((a, b) => b.id.localeCompare(a.id));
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

  const handlePrune = () => {
    setIsPruning(false);
    toast.success(t('Pembersihan anggota tidak aktif berhasil dijalankan! 🧹'));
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
                            <span className="font-bold text-foreground text-xs truncate">
                              {m.name}
                            </span>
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
                      15 days ago
                    </SettingsTableCell>

                    <SettingsTableCell className="text-foreground/80">
                      7 years ago
                    </SettingsTableCell>

                    <SettingsTableCell className="text-muted-foreground">
                      Invite link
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
                                  onUpdateMembers?.((prev) =>
                                    prev.map((item) =>
                                      item.id === m.id
                                        ? { ...item, role: r }
                                        : item,
                                    ),
                                  );
                                  try {
                                    await colonyApi.updateMemberRole(activeColony.id, m.id, r);
                                  } catch {}
                                  toast.success(
                                    t(
                                      `Peran ${m.name} diubah menjadi ${r}`,
                                    ),
                                  );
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
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        {m.role === 'owner' && (
                          <span title="Owner">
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
                          title={m.status === 'online' ? 'Online' : 'Offline'}
                        />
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
                            onClick={() => {
                              const newNick = prompt(
                                t('Masukkan nama panggilan baru:'),
                                m.name,
                              );
                              if (newNick && newNick.trim()) {
                                onUpdateMembers?.((prev) =>
                                  prev.map((item) =>
                                    item.id === m.id
                                      ? { ...item, name: newNick.trim() }
                                      : item,
                                  ),
                                );
                                toast.success(t('Nama panggilan diperbarui!'));
                              }
                            }}
                            className="text-xs cursor-pointer"
                          >
                            {t('Change Nickname')}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => {
                              onUpdateMembers?.((prev) =>
                                prev.filter((item) => item.id !== m.id),
                              );
                              toast.success(
                                t(`${m.name} telah dikeluarkan dari server.`),
                              );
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
    </div>
  );
}
