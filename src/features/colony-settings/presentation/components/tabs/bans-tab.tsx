import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsSearchInput,
} from '@/shared/ui/settings-ui';
import { toast } from 'sonner';
import { getSocket } from '@/core/providers/socket-provider';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import type { Colony, ColonyBan, ColonyMember } from '@/features/chat/domain/entities/chat-types';
import { BansList } from '@/features/colony-settings/presentation/components/tabs/bans/bans-list';
import { BanMemberDialog } from '@/features/colony-settings/presentation/components/tabs/bans/ban-member-dialog';

interface BansTabProps {
  activeColony: Colony;
  members?: ColonyMember[];
  serverBans: ColonyBan[];
  setServerBans: React.Dispatch<React.SetStateAction<ColonyBan[]>>;
  onUpdateMembers?: (updater: (prev: ColonyMember[]) => ColonyMember[]) => void;
  onNavigateSection?: (section: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

const COMMON_BAN_REASONS = [
  'Melanggar aturan komunitas',
  'Spam atau promosi tidak sah',
  'Pelecehan atau perilaku toxic',
  'Akun bot mencurigakan',
];

export function BansTab({
  activeColony,
  members = [],
  serverBans,
  setServerBans,
  onUpdateMembers,
  onNavigateSection,
  t,
}: BansTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isBanDialogOpen, setIsBanDialogOpen] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [customUserId, setCustomUserId] = useState('');
  const [customUserName, setCustomUserName] = useState('');
  const [banReason, setBanReason] = useState(COMMON_BAN_REASONS[0]);
  const [deleteMessageDays, setDeleteMessageDays] = useState<string>('0');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch fresh bans on mount
  useEffect(() => {
    let isMounted = true;
    const fetchBans = async () => {
      try {
        const bans = await colonyApi.getBans(activeColony.id);
        if (isMounted && Array.isArray(bans)) {
          setServerBans(bans);
        }
      } catch (err) {
        console.error('Failed to load bans:', err);
      }
    };
    fetchBans();
    return () => {
      isMounted = false;
    };
  }, [activeColony.id, setServerBans]);

  // Live Socket listener for bans / unbans
  useEffect(() => {
    const s = getSocket();
    const handleBanned = (payload: any) => {
      if (!payload || payload.hubId !== activeColony.id) return;
      colonyApi.getBans(activeColony.id).then((fresh) => {
        if (Array.isArray(fresh)) setServerBans(fresh);
      }).catch(() => {});
    };

    const handleUnbanned = (payload: any) => {
      if (!payload || payload.hubId !== activeColony.id) return;
      setServerBans((prev) => prev.filter((b) => b.userId !== payload.userId && b.id !== payload.userId));
    };

    s.on('COMMUNITY_USER_BANNED', handleBanned);
    s.on('COMMUNITY_USER_UNBANNED', handleUnbanned);
    return () => {
      s.off('COMMUNITY_USER_BANNED', handleBanned);
      s.off('COMMUNITY_USER_UNBANNED', handleUnbanned);
    };
  }, [activeColony.id, setServerBans]);

  const filteredBans = useMemo(() => {
    if (!searchQuery.trim()) return serverBans;
    const q = searchQuery.toLowerCase().trim();
    return serverBans.filter(
      (b) =>
        b.userName.toLowerCase().includes(q) ||
        (b.userEmail && b.userEmail.toLowerCase().includes(q)) ||
        b.userId.toLowerCase().includes(q)
    );
  }, [serverBans, searchQuery]);

  const handleRevokeBan = async (ban: ColonyBan) => {
    try {
      await colonyApi.unbanUser(activeColony.id, ban.userId);
      setServerBans((prev) => prev.filter((b) => b.id !== ban.id && b.userId !== ban.userId));
      toast.success(t('Blokir untuk {{username}} telah dicabut! ✅', { username: ban.userName }));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mencabut blokir untuk {{username}}.', { username: ban.userName }));
    }
  };

  const handleCreateBan = async (e: React.FormEvent) => {
    e.preventDefault();
    let targetId = selectedMemberId;
    let targetName = '';

    if (targetId && targetId !== 'custom') {
      const target = members.find((m) => m.id === targetId);
      targetName = target?.name || targetId;
    } else {
      targetId = customUserId.trim();
      targetName = customUserName.trim() || targetId;
    }

    if (!targetId) {
      toast.error(t('Pilih anggota atau masukkan ID pengguna yang akan diblokir.'));
      return;
    }

    setIsSubmitting(true);
    try {
      const delDays = Number(deleteMessageDays || 0);
      const banned = await colonyApi.banUser(activeColony.id, {
        userId: targetId,
        userName: targetName,
        reason: banReason,
        deleteMessageDays: delDays,
      });

      setServerBans((prev) => [banned, ...prev.filter((b) => b.userId !== targetId)]);
      onUpdateMembers?.((prev) => prev.filter((m) => m.id !== targetId));

      setIsBanDialogOpen(false);
      setSelectedMemberId('');
      setCustomUserId('');
      setCustomUserName('');
      setBanReason(COMMON_BAN_REASONS[0]);
      setDeleteMessageDays('0');

      toast.success(
        banned.deletedMessagesCount
          ? t('{{name}} diblokir & {{count}} pesan dihapus 🚫', { name: targetName, count: banned.deletedMessagesCount })
          : t('{{name}} telah diblokir dari server 🚫', { name: targetName }),
      );
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memblokir pengguna.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 w-full">
      <SettingsPageHeader
        title={t('Colony Ban List')}
        description={
          <>
            {t(
              'Bans by default are by account and IP. Ban circumvention can be reinforced with phone verification in'
            )}{' '}
            <button
              type="button"
              onClick={() => onNavigateSection?.('safety-setup')}
              className="text-primary hover:underline font-semibold cursor-pointer"
            >
              {t('Safety Setup')}
            </button>
            .
          </>
        }
      />

      {/* Search Bar & Ban Button */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <SettingsSearchInput
          value={searchQuery}
          onValueChange={setSearchQuery}
          placeholder={t('Search Bans by User Id or Username')}
          containerClassName="max-w-md flex-1"
        />

        <SettingsButton
          variant="primary"
          size="default"
          onClick={() => setIsBanDialogOpen(true)}
          className="shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('Blokir Anggota')}</span>
        </SettingsButton>
      </div>

      {/* Main Container (Empty state or List) */}
      <BansList
        filteredBans={filteredBans}
        searchQuery={searchQuery}
        onRevokeBan={handleRevokeBan}
        t={t}
      />

      {/* Ban Member Dialog */}
      <BanMemberDialog
        isBanDialogOpen={isBanDialogOpen}
        setIsBanDialogOpen={setIsBanDialogOpen}
        members={members}
        selectedMemberId={selectedMemberId}
        setSelectedMemberId={setSelectedMemberId}
        customUserId={customUserId}
        setCustomUserId={setCustomUserId}
        customUserName={customUserName}
        setCustomUserName={setCustomUserName}
        banReason={banReason}
        setBanReason={setBanReason}
        deleteMessageDays={deleteMessageDays}
        setDeleteMessageDays={setDeleteMessageDays}
        isSubmitting={isSubmitting}
        banReasons={COMMON_BAN_REASONS}
        onSubmit={handleCreateBan}
        t={t}
      />
    </div>
  );
}
