import { useState, useEffect, useMemo } from 'react';
import {
  Copy,
  Check,
  X,
  AlertTriangle,
  Pause,
  Play,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsBanner,
  SettingsTableContainer,
  SettingsTable,
  SettingsTableHeader,
  SettingsTableBody,
  SettingsTableRow,
  SettingsTableHead,
  SettingsTableCell,
  SettingsTableEmpty,
  SettingsInput,
  SettingsSearchInput,
  SettingsField,
  SettingsSelectTrigger,
  SettingsSelectContent,
  SettingsCard,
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
  Select,
  SelectItem,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { CommunityAvatar } from '@/features/chat/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { colonyApi } from '@/chat/chat-api';
import { buildInviteUrl } from '@/features/colonies/api/colonies-api';
import { useTranslation } from '@/core/i18n';
import type { Colony, ColonyChannel, ColonyInvite, ColonyMember } from '@/chat/chat-types';

export interface ChannelInvitesTabProps {
  channel: ColonyChannel;
  activeColony?: Colony | null;
  members?: ColonyMember[];
}

export function ChannelInvitesTab({
  channel,
  activeColony,
  members = [],
}: ChannelInvitesTabProps) {
  const { t } = useTranslation();
  const colonyId = activeColony?.id || channel.colonyId || 'anticeil';
  const serverName = activeColony?.name || 'Server';

  // State
  const [invites, setInvites] = useState<ColonyInvite[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Security Actions Modal State (Pause Invites & DMs)
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [pauseDuration, setPauseDuration] = useState('2 hours');
  const [securityPauseInvites, setSecurityPauseInvites] = useState(false);
  const [securityPauseDMs, setSecurityPauseDMs] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  // Invite Friends Modal State
  const [isInviteFriendsOpen, setIsInviteFriendsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [invitedUserIds, setInvitedUserIds] = useState<Set<string>>(new Set());
  const [isCopiedActiveInvite, setIsCopiedActiveInvite] = useState(false);

  // Edit Invite Link inside Modal
  const [isEditLinkOpen, setIsEditLinkOpen] = useState(false);
  const [customExpiry, setCustomExpiry] = useState('7d');
  const [customMaxUses, setCustomMaxUses] = useState(0);

  // Active Invite Code
  const primaryCode = useMemo(() => {
    if (invites.length > 0 && invites[0].code) {
      return invites[0].code;
    }
    return activeColony?.inviteCode || '';
  }, [invites, activeColony?.inviteCode]);

  // Load Invites & Pause Status from Database
  useEffect(() => {
    let isMounted = true;
    colonyApi.getInvites(colonyId).then((res) => {
      if (isMounted) {
        setInvites(Array.isArray(res) ? res : []);
      }
    });

    colonyApi.getPauseInvites(colonyId).then((res) => {
      if (isMounted && res) {
        setIsPaused(Boolean(res.isPaused));
        setSecurityPauseInvites(Boolean(res.isPaused));
        if (res.pauseDuration) setPauseDuration(res.pauseDuration);
        if (res.pauseDMs !== undefined) setSecurityPauseDMs(Boolean(res.pauseDMs));
      }
    });

    return () => {
      isMounted = false;
    };
  }, [colonyId]);

  // Copy helper
  const handleCopyInvite = (code: string) => {
    if (!code) return;
    navigator.clipboard.writeText(buildInviteUrl(code));
    setCopiedCode(code);
    toast.success(t('Tautan undangan berhasil disalin! 📋'));
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const getExpiryIso = (code: string) => {
    if (code === 'never') return null;
    const msMap: Record<string, number> = {
      '30m': 30 * 60000,
      '1h': 3600000,
      '6h': 6 * 3600000,
      '1d': 86400000,
      '7d': 7 * 86400000,
    };
    return new Date(Date.now() + (msMap[code] || 7 * 86400000)).toISOString();
  };

  const handleCopyActiveInviteUrl = async () => {
    let codeToCopy = primaryCode;
    if (!codeToCopy) {
      try {
        const created = await colonyApi.createInvite(colonyId, {
          maxUses: customMaxUses,
          expiresAt: getExpiryIso(customExpiry),
          channelId: channel.id,
        });
        setInvites((prev) => [created, ...prev]);
        codeToCopy = created.code;
      } catch (err: any) {
        toast.error(err?.message || t('Gagal membuat tautan undangan.'));
        return;
      }
    }
    navigator.clipboard.writeText(buildInviteUrl(codeToCopy));
    setIsCopiedActiveInvite(true);
    toast.success(t('Tautan undangan berhasil disalin! 📋'));
    setTimeout(() => setIsCopiedActiveInvite(false), 2000);
  };

  // Revoke invite
  const handleRevoke = async (inviteId: string) => {
    try {
      await colonyApi.revokeInvite(colonyId, inviteId);
      setInvites((prev) => prev.filter((i) => i.id !== inviteId));
      toast.success(t('Undangan berhasil dibatalkan.'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mencabut tautan undangan.'));
    }
  };

  // Security actions save (persisted to PostgreSQL)
  const handleSaveSecurityActions = async () => {
    try {
      const updated = await colonyApi.setPauseInvites(colonyId, {
        isPaused: securityPauseInvites,
        pauseDuration,
        pauseDMs: securityPauseDMs,
      });
      setIsPaused(Boolean(updated.isPaused));
      setIsSecurityModalOpen(false);
      if (updated.isPaused) {
        toast.info(t('Semua tautan undangan dijeda selama {{duration}}.', { duration: pauseDuration }));
      } else {
        toast.success(t('Undangan colony aktif kembali.'));
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menyimpan status jeda undangan.'));
    }
  };

  // Invite single friend via backend server invitations table
  const handleInviteFriend = async (memberId: string, memberName: string) => {
    try {
      const res = await colonyApi.inviteUserToServer(colonyId, memberId);
      if (res.success || res.alreadyMember || res.alreadyInvited) {
        setInvitedUserIds((prev) => new Set([...prev, memberId]));
        toast.success(res.message || t('Undangan berhasil dikirim ke {{name}}! 🚀', { name: memberName }));
      } else {
        toast.error(res.message || t('Gagal mengirim undangan.'));
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengirim undangan.'));
    }
  };

  // Generate new invite link with custom expiration
  const handleGenerateNewInvite = async () => {
    const expiresAt = getExpiryIso(customExpiry);

    try {
      const created = await colonyApi.createInvite(colonyId, {
        maxUses: customMaxUses,
        expiresAt,
        channelId: channel.id,
      });
      setInvites((prev) => [created, ...prev.filter((i) => i.id !== created.id)]);
      setIsEditLinkOpen(false);
      toast.success(t('Tautan undangan baru berhasil dibuat! 🎉'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal membuat tautan undangan baru.'));
    }
  };

  // Format remaining time in countdown style e.g. "29:23:59:43" or "29 days"
  const formatRemainingTime = (expiresAt?: string | null) => {
    if (!expiresAt) return t('Never');
    const remainingMs = new Date(expiresAt).getTime() - Date.now();
    if (remainingMs <= 0) return t('Expired');

    const totalSeconds = Math.floor(remainingMs / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (days > 0) {
      return `${days}:${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  // Filter members for friend invite modal
  const filteredMembers = useMemo(() => {
    if (!searchQuery.trim()) return members;
    const q = searchQuery.toLowerCase();
    return members.filter(
      (m) =>
        (m.name && m.name.toLowerCase().includes(q)) ||
        (m.username && m.username.toLowerCase().includes(q)) ||
        (m.email && m.email.toLowerCase().includes(q)),
    );
  }, [members, searchQuery]);

  const customExpiryLabel =
    customExpiry === 'never'
      ? 'never'
      : customExpiry === '1d'
      ? '1 day'
      : customExpiry === '30m'
      ? '30 minutes'
      : customExpiry === '1h'
      ? '1 hour'
      : customExpiry === '6h'
      ? '6 hours'
      : '7 days';

  const activeInviteUrl = primaryCode ? buildInviteUrl(primaryCode) : '';

  return (
    <div className="w-full space-y-6">
      <SettingsPageHeader
        title={t('Invites')}
        description={
          <>
            {t("Here's a list of all active invite links. You can revoke any one or")}{' '}
            <button
              type="button"
              onClick={() => setIsInviteFriendsOpen(true)}
              className="text-primary hover:underline font-semibold cursor-pointer"
            >
              {t('create one.')}
            </button>
          </>
        }
        actions={
          <>
            <SettingsButton
              variant={isPaused ? 'warning' : 'destructive'}
              onClick={() => {
                setSecurityPauseInvites(isPaused);
                setIsSecurityModalOpen(true);
              }}
            >
              {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{isPaused ? t('Invites Paused ({{duration}})', { duration: pauseDuration }) : t('Pause Invites')}</span>
            </SettingsButton>

            <SettingsButton
              variant="primary"
              onClick={() => setIsInviteFriendsOpen(true)}
            >
              {t('Create Invite Link')}
            </SettingsButton>
          </>
        }
      />

      {isPaused && (
        <SettingsBanner tone="warning" icon={<AlertTriangle className="w-4 h-4" />}>
          {t('Undangan colony sedang dijeda. Pengguna baru tidak dapat bergabung menggunakan tautan undangan.')}
        </SettingsBanner>
      )}

      {/* Invites Table */}
      <SettingsTableContainer>
        <SettingsTable>
          <SettingsTableHeader>
            <SettingsTableRow className="hover:bg-transparent">
              <SettingsTableHead>{t('INVITER')}</SettingsTableHead>
              <SettingsTableHead>{t('INVITE CODE')}</SettingsTableHead>
              <SettingsTableHead>{t('USES')}</SettingsTableHead>
              <SettingsTableHead>{t('EXPIRES')}</SettingsTableHead>
              <SettingsTableHead>{t('ROLES')}</SettingsTableHead>
              <SettingsTableHead className="text-right w-12" />
            </SettingsTableRow>
          </SettingsTableHeader>
          <SettingsTableBody>
            {invites.length === 0 ? (
              <SettingsTableEmpty colSpan={6}>
                {t('Belum ada tautan undangan aktif. Klik "create one." di atas untuk membuat tautan baru.')}
              </SettingsTableEmpty>
            ) : (
              invites.map((inv) => (
                <SettingsTableRow key={inv.id} className="group">
                  <SettingsTableCell>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CommunityAvatar
                        name={inv.inviterName || t('User')}
                        size={24}
                        className="shrink-0"
                      />
                      <span className="font-semibold text-foreground text-xs truncate max-w-[140px]">
                        {inv.inviterName || t('User')}
                      </span>
                    </div>
                  </SettingsTableCell>

                  <SettingsTableCell>
                    <button
                      type="button"
                      onClick={() => handleCopyInvite(inv.code)}
                      className="font-mono text-xs text-foreground hover:text-primary transition-colors flex items-center gap-1.5 cursor-pointer group/code"
                      title={t('Salin Tautan Undangan')}
                    >
                      <span className="font-medium">{inv.code}</span>
                      {copiedCode === inv.code ? (
                        <Check className="w-3.5 h-3.5 text-success" />
                      ) : (
                        <Copy className="w-3 h-3 opacity-0 group-hover/code:opacity-100 text-muted-foreground transition-opacity" />
                      )}
                    </button>
                  </SettingsTableCell>

                  <SettingsTableCell className="text-muted-foreground font-mono">
                    {inv.uses} / {(inv.maxUses && inv.maxUses > 0) ? inv.maxUses : '∞'}
                  </SettingsTableCell>

                  <SettingsTableCell className="text-muted-foreground font-mono">
                    {formatRemainingTime(inv.expiresAt)}
                  </SettingsTableCell>

                  <SettingsTableCell className="text-muted-foreground">
                    <span className="text-xs text-muted-foreground">@everyone</span>
                  </SettingsTableCell>

                  <SettingsTableCell className="text-right">
                    <SettingsButton
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleRevoke(inv.id)}
                      className="hover:text-destructive hover:border-destructive/40 opacity-70 group-hover:opacity-100"
                      title={t('Batalkan Undangan (Revoke)')}
                    >
                      <X className="w-3.5 h-3.5" />
                    </SettingsButton>
                  </SettingsTableCell>
                </SettingsTableRow>
              ))
            )}
          </SettingsTableBody>
        </SettingsTable>
      </SettingsTableContainer>

      {/* Security Actions Modal */}
      <Dialog open={isSecurityModalOpen} onOpenChange={setIsSecurityModalOpen}>
        <DialogContent size="md" className="bg-background text-foreground border border-border p-5 rounded-2xl">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-base font-bold text-foreground">
              {t('Security Actions')}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <SettingsField label={t('Duration')}>
              <Select value={pauseDuration} onValueChange={setPauseDuration}>
                <SettingsSelectTrigger className="w-full h-9">
                  <SelectValue />
                </SettingsSelectTrigger>
                <SettingsSelectContent>
                  <SelectItem value="1 hour">{t('1 jam')}</SelectItem>
                  <SelectItem value="2 hours">{t('2 jam')}</SelectItem>
                  <SelectItem value="4 hours">{t('4 jam')}</SelectItem>
                  <SelectItem value="6 hours">{t('6 jam')}</SelectItem>
                  <SelectItem value="12 hours">{t('12 jam')}</SelectItem>
                  <SelectItem value="24 hours">{t('24 jam')}</SelectItem>
                </SettingsSelectContent>
              </Select>
            </SettingsField>

            <SettingsCard padding="sm" className="flex items-start justify-between gap-3">
              <div className="space-y-1 flex-1">
                <div className="text-xs font-bold text-foreground">{t('Pause Invites')}</div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {t('Temporarily stop new members from joining this colony via invite or vanity links.')}
                </p>
              </div>
              <Switch
                checked={securityPauseInvites}
                onCheckedChange={setSecurityPauseInvites}
                className="shrink-0 cursor-pointer"
              />
            </SettingsCard>

            <SettingsCard padding="sm" className="flex items-start justify-between gap-3">
              <div className="space-y-1 flex-1">
                <div className="text-xs font-bold text-foreground">{t('Pause DMs')}</div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {t('Temporarily stop new direct messages from being sent between members in your colony. Friends can still DM each other, moderators can still DM members, and your Apps can still DM members.')}
                </p>
              </div>
              <Switch
                checked={securityPauseDMs}
                onCheckedChange={setSecurityPauseDMs}
                className="shrink-0 cursor-pointer"
              />
            </SettingsCard>
          </div>

          <DialogFooter className="flex items-center justify-end gap-2 pt-2">
            <SettingsButton
              variant="ghost"
              onClick={() => setIsSecurityModalOpen(false)}
            >
              {t('Cancel')}
            </SettingsButton>
            <SettingsButton
              variant="primary"
              onClick={handleSaveSecurityActions}
            >
              {t('Save')}
            </SettingsButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invite Friends Modal */}
      <Dialog open={isInviteFriendsOpen} onOpenChange={setIsInviteFriendsOpen}>
        <DialogContent size="md" className="bg-background text-foreground border border-border p-5 rounded-2xl space-y-3.5">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-base font-bold text-foreground">
              {t('Invite friends to {{name}}\'s server', { name: serverName })}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {t('Recipients will land in #{{channel}}', { channel: channel.name })}
            </DialogDescription>
          </DialogHeader>

          <SettingsSearchInput
            value={searchQuery}
            onValueChange={setSearchQuery}
            placeholder={t('Search for friends')}
          />

          <div className="max-h-60 overflow-y-auto space-y-1 custom-scrollbar pr-1">
            {filteredMembers.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">
                {t('Tidak ada teman atau anggota ditemukan.')}
              </div>
            ) : (
              filteredMembers.map((member) => {
                const isInvited = invitedUserIds.has(member.id);
                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between p-2 rounded-xl border border-transparent hover:border-border/70 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CommunityAvatar
                        name={member.name || 'Member'}
                        imageUrl={member.avatar}
                        size={32}
                        showStatus
                        status={member.status || 'online'}
                      />
                      <div className="min-w-0 flex-1">
                        <DisplayNameText
                          name={member.name}
                          userId={member.id}
                          className="text-xs font-bold text-foreground truncate block"
                        />
                        <span className="text-[10px] text-muted-foreground truncate block">
                          {member.customStatus || member.email || member.role || t('Member')}
                        </span>
                      </div>
                    </div>

                    <SettingsButton
                      size="xs"
                      variant={isInvited ? 'success' : 'outline'}
                      onClick={() => handleInviteFriend(member.id, member.name || t('Teman'))}
                      disabled={isInvited}
                      className="shrink-0"
                    >
                      {isInvited ? t('Sent') : t('Invite')}
                    </SettingsButton>
                  </div>
                );
              })
            )}
          </div>

          <div className="pt-2 border-t border-border/60 space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
              {t('Or, send a colony invite link to a friend')}
            </span>
            <div className="flex items-center gap-2">
              <SettingsInput
                type="text"
                readOnly
                value={activeInviteUrl}
                className="flex-1 font-mono select-all"
              />
              <SettingsButton
                variant={isCopiedActiveInvite ? 'success' : 'primary'}
                size="sm"
                onClick={handleCopyActiveInviteUrl}
                className="shrink-0"
              >
                {isCopiedActiveInvite ? t('Copied') : t('Copy')}
              </SettingsButton>
            </div>

            <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-0.5">
              <span>{t('Your invite link expires in {{label}}.', { label: customExpiryLabel })}</span>
              <button
                type="button"
                onClick={() => setIsEditLinkOpen((prev) => !prev)}
                className="text-primary hover:underline font-semibold cursor-pointer"
              >
                {t('Edit invite link.')}
              </button>
            </div>

            {isEditLinkOpen && (
              <SettingsCard padding="sm" className="space-y-3 animate-in fade-in-50 duration-150">
                <div className="grid grid-cols-2 gap-3">
                  <SettingsField label={t('Expire After')}>
                    <Select value={customExpiry} onValueChange={setCustomExpiry}>
                      <SettingsSelectTrigger className="h-8">
                        <SelectValue />
                      </SettingsSelectTrigger>
                      <SettingsSelectContent>
                        <SelectItem value="30m">{t('30 minutes')}</SelectItem>
                        <SelectItem value="1h">{t('1 hour')}</SelectItem>
                        <SelectItem value="6h">{t('6 hours')}</SelectItem>
                        <SelectItem value="1d">{t('1 day')}</SelectItem>
                        <SelectItem value="7d">{t('7 days')}</SelectItem>
                        <SelectItem value="never">{t('Never')}</SelectItem>
                      </SettingsSelectContent>
                    </Select>
                  </SettingsField>
                  <SettingsField label={t('Max Number of Uses')}>
                    <Select value={String(customMaxUses)} onValueChange={(val) => setCustomMaxUses(Number(val))}>
                      <SettingsSelectTrigger className="h-8">
                        <SelectValue />
                      </SettingsSelectTrigger>
                      <SettingsSelectContent>
                        <SelectItem value="0">{t('No limit')}</SelectItem>
                        <SelectItem value="1">{t('1 use')}</SelectItem>
                        <SelectItem value="5">{t('5 uses')}</SelectItem>
                        <SelectItem value="10">{t('10 uses')}</SelectItem>
                        <SelectItem value="25">{t('25 uses')}</SelectItem>
                        <SelectItem value="50">{t('50 uses')}</SelectItem>
                        <SelectItem value="100">{t('100 uses')}</SelectItem>
                      </SettingsSelectContent>
                    </Select>
                  </SettingsField>
                </div>
                <div className="flex justify-end">
                  <SettingsButton
                    size="xs"
                    variant="primary"
                    onClick={handleGenerateNewInvite}
                  >
                    {t('Generate a New Link')}
                  </SettingsButton>
                </div>
              </SettingsCard>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
