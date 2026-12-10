import React, { useState, useMemo, useEffect } from 'react';
import {
  Ban,
  ShieldAlert,
  Plus,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsSearchInput,
  SettingsListCard,
  SettingsListRow,
  SettingsEmptyState,
  SettingsCard,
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
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { getSocket } from '@/providers/socket-provider';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import type { Colony, ColonyBan, ColonyMember } from '@/chat/chat-types';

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
      {filteredBans.length === 0 ? (
        <SettingsEmptyState
          icon={<Ban className="w-5 h-5" />}
          title={searchQuery ? t('No Bans Found') : t('No Bans')}
          description={
            searchQuery
              ? t('Tidak ada pengguna diblokir yang cocok dengan "{{query}}".', { query: searchQuery })
              : t("You haven't banned anybody... but if and when you must, do not hesitate!")
          }
          className="min-h-[320px] flex flex-col items-center justify-center"
        />
      ) : (
        <SettingsListCard>
          {filteredBans.map((ban) => (
            <SettingsListRow
              key={ban.id}
              interactive
              className="flex-col sm:flex-row sm:items-center items-start"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-full border border-destructive/50 bg-transparent flex items-center justify-center shrink-0 text-destructive">
                  <Ban className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <DisplayNameText
                      name={ban.userName}
                      userId={ban.userId}
                      className="text-xs font-bold text-foreground truncate"
                    />
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {t('ID: {{id}}', { id: ban.userId })}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    <span className="font-semibold text-foreground/80">
                      {t('Reason')}:
                    </span>{' '}
                    {ban.reason || t('Melanggar aturan komunitas')}
                    {ban.bannedByName && ` • ${t('oleh')} ${ban.bannedByName}`}
                  </p>
                </div>
              </div>

              <SettingsButton
                size="sm"
                variant="destructive"
                onClick={() => handleRevokeBan(ban)}
                className="shrink-0"
              >
                {t('Revoke Ban')}
              </SettingsButton>
            </SettingsListRow>
          ))}
        </SettingsListCard>
      )}

      {/* Ban Member Dialog */}
      <Dialog open={isBanDialogOpen} onOpenChange={setIsBanDialogOpen}>
        <DialogContent size="md" className="bg-background border border-border text-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
              <ShieldAlert className="w-4 h-4 text-destructive" />
              <span>{t('Blokir Pengguna dari Colony')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {t('Pengguna yang diblokir akan dikeluarkan dari colony dan tidak dapat bergabung kembali melalui undangan.')}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateBan} className="space-y-4 pt-2">
            <SettingsFormDropdown
              label={t('Pilih Anggota')}
              value={selectedMemberId}
              onChange={(val) => setSelectedMemberId(val)}
              placeholder={t('-- Pilih anggota colony --')}
              options={[
                { value: '', label: t('-- Pilih anggota colony --') },
                ...members.map((m) => ({
                  value: m.id,
                  label: `${m.name} (${m.id})`,
                })),
                { value: 'custom', label: t('+ Masukkan ID kustom') },
              ]}
            />

            {selectedMemberId === 'custom' && (
              <SettingsCard padding="sm" className="space-y-3">
                <SettingsField label={t('User ID')}>
                  <SettingsInput
                    value={customUserId}
                    onChange={(e) => setCustomUserId(e.target.value)}
                    placeholder={t('mis. user_12345')}
                    className="h-8"
                    required
                  />
                </SettingsField>
                <SettingsField label={t('Username')}>
                  <SettingsInput
                    value={customUserName}
                    onChange={(e) => setCustomUserName(e.target.value)}
                    placeholder={t('mis. toxic_user')}
                    className="h-8"
                  />
                </SettingsField>
              </SettingsCard>
            )}

            <div className="space-y-2">
              <SettingsFormDropdown
                label={t('Alasan Pemblokiran')}
                value={banReason}
                onChange={(val) => setBanReason(val)}
                options={COMMON_BAN_REASONS.map((r) => ({
                  value: r,
                  label: r,
                }))}
              />
              <SettingsInput
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder={t('Alasan spesifik...')}
                className="h-8"
              />
            </div>

            <SettingsFormDropdown
              label={t('Hapus Riwayat Pesan')}
              value={deleteMessageDays}
              onChange={(val) => setDeleteMessageDays(val)}
              options={[
                { value: '0', label: t('Jangan hapus pesan') },
                { value: '1', label: t('24 jam terakhir') },
                { value: '7', label: t('7 hari terakhir') },
              ]}
            />

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/60">
              <SettingsButton
                variant="ghost"
                onClick={() => setIsBanDialogOpen(false)}
              >
                {t('Batal')}
              </SettingsButton>
              <SettingsButton
                type="submit"
                variant="destructive"
                disabled={isSubmitting}
              >
                {isSubmitting ? t('Memblokir...') : t('Konfirmasi Blokir')}
              </SettingsButton>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
