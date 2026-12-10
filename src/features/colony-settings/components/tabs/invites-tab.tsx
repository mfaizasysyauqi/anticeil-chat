import React, { useEffect, useState } from 'react';
import {
  Copy,
  Trash2,
  Pause,
  Play,
  Check,
  RefreshCw,
  Loader2,
  AlertTriangle,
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
import { toast } from 'sonner';
import { CommunityAvatar } from '@/features/chat/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { colonyApi } from '@/chat/chat-api';
import { buildInviteUrl } from '@/features/colonies/api/colonies-api';
import type { Colony, CommunityInvite } from '@/chat/chat-types';

interface InvitesTabProps {
  activeColony: Colony;
  serverInvites: CommunityInvite[];
  setServerInvites: React.Dispatch<React.SetStateAction<CommunityInvite[]>>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function InvitesTab({
  activeColony,
  serverInvites,
  setServerInvites,
  t,
}: InvitesTabProps) {
  const [isPaused, setIsPaused] = useState(false);
  const [isTogglingPause, setIsTogglingPause] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [primaryCodeOverride, setPrimaryCodeOverride] = useState<{ colonyId: string; code: string } | null>(null);
  const [inviteExpiry, setInviteExpiry] = useState<'7d' | '1d' | '30d' | 'never'>('7d');
  const [maxUses, setMaxUses] = useState(0);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    colonyApi.getPauseInvites(activeColony.id).then((res) => {
      if (mounted && res) {
        setIsPaused(Boolean(res.isPaused));
      }
    });
    return () => {
      mounted = false;
    };
  }, [activeColony.id]);

  // Unique primary invite code persisted on colony row in database
  const primaryInviteCode =
    (primaryCodeOverride?.colonyId === activeColony.id ? primaryCodeOverride.code : null) ||
    activeColony.inviteCode ||
    '';

  const handleTogglePause = async () => {
    const nextPaused = !isPaused;
    setIsTogglingPause(true);
    try {
      const updated = await colonyApi.setPauseInvites(activeColony.id, {
        isPaused: nextPaused,
        pauseDuration: 'indefinite',
      });
      setIsPaused(Boolean(updated.isPaused));
      toast.info(
        updated.isPaused
          ? t('Semua tautan undangan colony dijeda.')
          : t('Undangan colony telah diaktifkan kembali.'),
      );
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengubah status jeda undangan.'));
    } finally {
      setIsTogglingPause(false);
    }
  };

  const handleRegeneratePrimary = async () => {
    setIsRegenerating(true);
    try {
      const res = await colonyApi.regeneratePrimaryInvite(activeColony.id);
      if (res?.inviteCode) {
        setPrimaryCodeOverride({ colonyId: activeColony.id, code: res.inviteCode });
        toast.success(t('Kode undangan utama colony diperbarui! 🔄'));
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memperbarui kode undangan utama.'));
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleCreateInvite = async () => {
    const expiresAt =
      inviteExpiry === 'never'
        ? null
        : inviteExpiry === '1d'
        ? new Date(Date.now() + 86400000).toISOString()
        : inviteExpiry === '30d'
        ? new Date(Date.now() + 30 * 86400000).toISOString()
        : new Date(Date.now() + 7 * 86400000).toISOString();

    setIsCreating(true);
    try {
      const created = await colonyApi.createInvite(activeColony.id, {
        maxUses,
        expiresAt,
      });
      setServerInvites((prev) => [created, ...prev.filter((i) => i.id !== created.id)]);
      setIsModalOpen(false);
      toast.success(t('Tautan undangan baru berhasil dibuat! 🎉'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal membuat tautan undangan baru.'));
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopy = (code: string) => {
    if (!code) return;
    navigator.clipboard.writeText(buildInviteUrl(code));
    setCopiedCode(code);
    toast.success(t('Tautan undangan berhasil disalin! 📋'));
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="w-full space-y-6">
      <SettingsPageHeader
        title={t('Invites')}
        description={t('Create an invite link anyone can use to join, or invite friends directly.')}
        actions={
          <>
            <SettingsButton
              variant={isPaused ? 'warning' : 'destructive'}
              disabled={isTogglingPause}
              onClick={handleTogglePause}
            >
              {isPaused ? (
                <Play className="w-3.5 h-3.5" />
              ) : (
                <Pause className="w-3.5 h-3.5" />
              )}
              <span>{isPaused ? t('Resume Invites') : t('Pause Invites')}</span>
            </SettingsButton>

            <SettingsButton
              variant="primary"
              onClick={() => setIsModalOpen(true)}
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
              <SettingsTableHead>{t('EXPIRES IN')}</SettingsTableHead>
              <SettingsTableHead>{t('USES')}</SettingsTableHead>
              <SettingsTableHead className="text-right">{t('ACTIONS')}</SettingsTableHead>
            </SettingsTableRow>
          </SettingsTableHeader>
          <SettingsTableBody>
            {/* Primary Colony Invite Row */}
            <SettingsTableRow>
              <SettingsTableCell>
                <div className="flex items-center gap-2.5">
                  <div className="size-7 rounded-full border border-primary/60 bg-transparent text-primary flex items-center justify-center text-xs font-bold">
                    ⭐
                  </div>
                  <span className="font-bold text-foreground text-xs">
                    {activeColony.name} ({t('Colony Link')})
                  </span>
                </div>
              </SettingsTableCell>
              <SettingsTableCell className="font-mono font-bold text-foreground">
                {primaryInviteCode || t('Belum tersedia')}
              </SettingsTableCell>
              <SettingsTableCell className="text-muted-foreground">
                {t('Never')}
              </SettingsTableCell>
              <SettingsTableCell className="text-muted-foreground">
                ∞ {t('uses')}
              </SettingsTableCell>
              <SettingsTableCell className="text-right">
                <div className="flex items-center justify-end gap-1">
                  {primaryInviteCode && (
                    <SettingsButton
                      size="xs"
                      variant="ghost"
                      onClick={() => handleCopy(primaryInviteCode)}
                    >
                      {copiedCode === primaryInviteCode ? (
                        <Check className="w-3.5 h-3.5 text-success" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedCode === primaryInviteCode ? t('Copied') : t('Copy')}
                    </SettingsButton>
                  )}
                  <SettingsButton
                    size="icon-sm"
                    variant="ghost"
                    disabled={isRegenerating}
                    onClick={handleRegeneratePrimary}
                    title={t('Acak ulang kode undangan utama')}
                  >
                    {isRegenerating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                  </SettingsButton>
                </div>
              </SettingsTableCell>
            </SettingsTableRow>

            {/* Custom Created Invites */}
            {serverInvites.map((inv) => (
              <SettingsTableRow key={inv.id}>
                <SettingsTableCell>
                  <div className="flex items-center gap-2.5">
                    <CommunityAvatar
                      name={inv.inviterName || t('Member')}
                      size={28}
                    />
                    {inv.inviterName ? (
                      <DisplayNameText
                        name={inv.inviterName}
                        userId={inv.inviterId}
                        className="font-semibold text-foreground text-xs"
                      />
                    ) : (
                      <span className="font-semibold text-foreground text-xs">{t('You')}</span>
                    )}
                  </div>
                </SettingsTableCell>
                <SettingsTableCell className="font-mono text-foreground">
                  {inv.code}
                </SettingsTableCell>
                <SettingsTableCell className="text-muted-foreground">
                  {inv.expiresAt
                    ? new Date(inv.expiresAt).toLocaleDateString()
                    : t('Never')}
                </SettingsTableCell>
                <SettingsTableCell className="text-muted-foreground">
                  {inv.uses} / {(inv.maxUses && inv.maxUses > 0) ? inv.maxUses : '∞'} {t('uses')}
                </SettingsTableCell>
                <SettingsTableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <SettingsButton
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => handleCopy(inv.code)}
                    >
                      {copiedCode === inv.code ? (
                        <Check className="w-3.5 h-3.5 text-success" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </SettingsButton>
                    <SettingsButton
                      size="icon-sm"
                      variant="ghost"
                      onClick={async () => {
                        try {
                          await colonyApi.revokeInvite(activeColony.id, inv.id);
                          setServerInvites((prev) =>
                            prev.filter((i) => i.id !== inv.id),
                          );
                          toast.success(t('Tautan undangan telah dicabut.'));
                        } catch (err: any) {
                          toast.error(err?.message || t('Gagal mencabut tautan undangan.'));
                        }
                      }}
                      className="hover:text-destructive hover:border-destructive/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </SettingsButton>
                  </div>
                </SettingsTableCell>
              </SettingsTableRow>
            ))}
          </SettingsTableBody>
        </SettingsTable>
      </SettingsTableContainer>

      {/* Create Invite Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent size="md" className="bg-background border border-border text-foreground">
          <DialogHeader>
            <DialogTitle className="text-foreground">
              {t('Create Invite Link')}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {t('Konfigurasikan batas kedaluwarsa dan jumlah pemakaian tautan.')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <SettingsFormDropdown
              label={t('Expire After')}
              value={inviteExpiry}
              onChange={(val) => setInviteExpiry(val as any)}
              options={[
                { value: '1d', label: t('24 Hours') },
                { value: '7d', label: t('7 Days') },
                { value: '30d', label: t('30 Days') },
                { value: 'never', label: t('Never') },
              ]}
            />

            <SettingsFormDropdown
              label={t('Max Number of Uses')}
              value={String(maxUses)}
              onChange={(val) => setMaxUses(Number(val))}
              options={[
                { value: '0', label: t('No limit') },
                { value: '1', label: t('1 use') },
                { value: '5', label: t('5 uses') },
                { value: '10', label: t('10 uses') },
                { value: '25', label: t('25 uses') },
                { value: '50', label: t('50 uses') },
                { value: '100', label: t('100 uses') },
              ]}
            />
          </div>

          <DialogFooter className="mt-4 gap-2">
            <SettingsButton
              variant="outline"
              onClick={() => setIsModalOpen(false)}
            >
              {t('Cancel')}
            </SettingsButton>
            <SettingsButton
              variant="primary"
              disabled={isCreating}
              onClick={handleCreateInvite}
            >
              {isCreating ? t('Membuat...') : t('Generate Link')}
            </SettingsButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
