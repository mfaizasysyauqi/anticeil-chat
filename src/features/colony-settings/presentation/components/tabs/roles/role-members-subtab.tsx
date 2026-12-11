import React, { useMemo } from 'react';
import { Users, Trash2, Check } from 'lucide-react';
import {
  SettingsButton,
  SettingsSearchInput,
  SettingsEmptyState,
  SettingsListCard,
  SettingsListRow,
  SettingsCard,
} from '@/shared/ui/settings-ui';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import type { CommunityCustomRole, ColonyMember, Colony } from '@/features/chat/domain/entities/chat-types';

export interface RoleMembersSubtabProps {
  activeRole: CommunityCustomRole | null;
  activeColony?: Colony;
  members: ColonyMember[];
  assignedMemberIds: string[];
  setAssignedMemberIds: React.Dispatch<React.SetStateAction<string[]>>;
  memberSearchInRole: string;
  setMemberSearchInRole: (val: string) => void;
  isAddingMembersModalOpen: boolean;
  setIsAddingMembersModalOpen: (val: boolean) => void;
  onUpdateMembers?: (updater: (prev: ColonyMember[]) => ColonyMember[]) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function RoleMembersSubtab({
  activeRole,
  activeColony,
  members,
  assignedMemberIds,
  setAssignedMemberIds,
  memberSearchInRole,
  setMemberSearchInRole,
  isAddingMembersModalOpen,
  setIsAddingMembersModalOpen,
  onUpdateMembers,
  t,
}: RoleMembersSubtabProps) {
  const roleMembers = useMemo(() => {
    return members.filter((m) => {
      const isDirectlyAssigned = assignedMemberIds.includes(m.id);
      const isRoleMatching =
        activeRole &&
        m.role?.toLowerCase() === activeRole.name?.toLowerCase();
      const matchesSearch =
        !memberSearchInRole ||
        m.name.toLowerCase().includes(memberSearchInRole.toLowerCase()) ||
        (m.email && m.email.toLowerCase().includes(memberSearchInRole.toLowerCase()));
      return (isDirectlyAssigned || isRoleMatching) && matchesSearch;
    });
  }, [members, assignedMemberIds, activeRole, memberSearchInRole]);

  const handleRemoveMemberFromRole = async (member: ColonyMember) => {
    setAssignedMemberIds((prev) => prev.filter((id) => id !== member.id));
    if (activeColony) {
      try {
        await colonyApi.updateMemberRole(activeColony.id, member.id, 'member');
      } catch {}
    }
    onUpdateMembers?.((prev) =>
      prev.map((item) => (item.id === member.id ? { ...item, role: 'member' } : item)),
    );
    toast.success(t('Peran dicabut dari {{name}}.', { name: member.name }));
  };

  const handleToggleMemberRole = async (member: ColonyMember, isAssigned: boolean) => {
    if (isAssigned) {
      await handleRemoveMemberFromRole(member);
    } else {
      setAssignedMemberIds((prev) => [...prev, member.id]);
      const targetRole = activeRole?.name || 'member';
      if (activeColony) {
        try {
          await colonyApi.updateMemberRole(activeColony.id, member.id, targetRole);
        } catch {}
      }
      onUpdateMembers?.((prev) =>
        prev.map((item) => (item.id === member.id ? { ...item, role: targetRole } : item)),
      );
      toast.success(t('{{name}} ditambahkan ke peran {{role}}!', { name: member.name, role: targetRole }));
    }
  };

  return (
    <div className="space-y-4">
      {/* Search & Add Members Bar */}
      <div className="flex items-center gap-3">
        <SettingsSearchInput
          value={memberSearchInRole}
          onValueChange={setMemberSearchInRole}
          placeholder={t('Search Members')}
          containerClassName="flex-1"
        />

        <SettingsButton
          size="default"
          variant="primary"
          onClick={() => setIsAddingMembersModalOpen(true)}
          className="shrink-0"
        >
          {t('Add Members')}
        </SettingsButton>
      </div>

      {/* Member List or Empty State */}
      {roleMembers.length === 0 ? (
        <SettingsEmptyState
          icon={<Users className="w-5 h-5" />}
          description={
            <>
              {t('No members were found.')}{' '}
              <button
                type="button"
                onClick={() => setIsAddingMembersModalOpen(true)}
                className="text-primary hover:underline font-semibold cursor-pointer"
              >
                {t('Add members to this role.')}
              </button>
            </>
          }
        />
      ) : (
        <SettingsListCard>
          {roleMembers.map((m) => (
            <SettingsListRow key={m.id} interactive className="p-3">
              <div className="flex items-center gap-3">
                <CommunityAvatar
                  name={m.name}
                  imageUrl={m.avatar}
                  size={32}
                />
                <div>
                  <DisplayNameText
                    name={m.name}
                    userId={m.id}
                    className="text-xs font-bold text-foreground block"
                  />
                  <span className="text-xss text-muted-foreground">
                    @{m.name.toLowerCase().replace(/\s+/g, '_')}
                  </span>
                </div>
              </div>

              <SettingsButton
                variant="ghost"
                size="icon-sm"
                onClick={() => handleRemoveMemberFromRole(m)}
                className="hover:text-destructive hover:border-destructive/40"
                title={t('Hapus dari Peran')}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </SettingsButton>
            </SettingsListRow>
          ))}
        </SettingsListCard>
      )}

      {/* Add Members Selection Panel */}
      {isAddingMembersModalOpen && (
        <SettingsCard padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground">
              {t('Pilih Anggota untuk Peran Ini')}
            </span>
            <button
              type="button"
              onClick={() => setIsAddingMembersModalOpen(false)}
              className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div className="max-h-52 overflow-y-auto custom-scrollbar space-y-1 pr-1">
            {members.map((m) => {
              const isAlreadyAssigned = roleMembers.some(
                (rm) => rm.id === m.id,
              );
              return (
                <div
                  key={m.id}
                  onClick={() => handleToggleMemberRole(m, isAlreadyAssigned)}
                  className={cn(
                    'flex items-center justify-between p-2 rounded-lg text-xs border cursor-pointer transition-colors',
                    isAlreadyAssigned
                      ? 'border-primary text-primary bg-transparent font-semibold'
                      : 'border-transparent hover:border-border text-foreground',
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <CommunityAvatar
                      name={m.name}
                      imageUrl={m.avatar}
                      size={26}
                    />
                    <DisplayNameText name={m.name} userId={m.id} className="font-semibold" />
                  </div>
                  {isAlreadyAssigned && (
                    <Check className="w-4 h-4 text-primary" />
                  )}
                </div>
              );
            })}
          </div>
        </SettingsCard>
      )}
    </div>
  );
}
