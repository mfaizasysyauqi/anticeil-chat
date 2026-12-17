import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Colony } from '@/core/types';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import {
  saveStoredColonyInvitations,
  loadStoredColonies,
  saveStoredColonies,
  type ColonyInvitation,
} from '@/shared/contracts/colonies/colony';
import { extractInviteCode } from '@/shared/api/colonies/colonies-api';

interface UseColoniesActionsParams {
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
  handleSelectColony: (colonyId: string) => void;
  setPublicColonies: React.Dispatch<React.SetStateAction<Colony[]>>;
  colonyInvitations: ColonyInvitation[];
  setColonyInvitations: React.Dispatch<React.SetStateAction<ColonyInvitation[]>>;
  inviteCodeInput: string;
  setInviteCodeInput: (value: string) => void;
  setIsJoiningByCode: (value: boolean) => void;
}

export function useColoniesActions({
  currentUser,
  requireAuth,
  t,
  handleSelectColony,
  setPublicColonies,
  colonyInvitations,
  setColonyInvitations,
  inviteCodeInput,
  setInviteCodeInput,
  setIsJoiningByCode,
}: UseColoniesActionsParams) {
  const leaveMutation = useMutation({
    mutationFn: (colonyId: string) => colonyApi.leaveColony(colonyId),
  });

  const joinPublicMutation = useMutation({
    mutationFn: (community: Colony) => colonyApi.joinColony(community),
  });

  const joinByCodeMutation = useMutation({
    mutationFn: (code: string) => colonyApi.joinHub(code),
  });

  const acceptInviteMutation = useMutation({
    mutationFn: (inviteId: string) => colonyApi.acceptServerInvitation(inviteId),
  });

  const rejectInviteMutation = useMutation({
    mutationFn: (inviteId: string) => colonyApi.rejectServerInvitation(inviteId),
  });

  const handleLeaveColony = async (colony: Colony) => {
    try {
      await leaveMutation.mutateAsync(colony.id);
      window.dispatchEvent(new CustomEvent('anticeil_unread_counts_dirty'));
      toast.success(t('Berhasil keluar dari {{colony}}.', { colony: colony.name }));
    } catch {
      toast.error(t('Gagal keluar dari colony'));
    }
  };

  const handleJoinPublic = async (community: Colony) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleJoinPublic(community),
        t('Gabung Komunitas'),
        t('Masuk ke Anticeil untuk bergabung dengan colony komunitas ini.'),
      );
      return;
    }
    try {
      const joined = await joinPublicMutation.mutateAsync(community);
      toast.success(t('Berhasil bergabung dengan {{name}}!', { name: community.name }));
      handleSelectColony(joined.id || community.id);
    } catch {
      toast.error(t('Colony sudah tidak tersedia atau gagal bergabung'));
      setPublicColonies((prev) => prev.filter((c) => c.id !== community.id));
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleJoinByCode(e),
        t('Gabung via Kode'),
        t('Masuk ke Anticeil untuk bergabung dengan colony via kode undangan.'),
      );
      return;
    }
    const code = extractInviteCode(inviteCodeInput) || inviteCodeInput.trim();
    if (!code) return;
    setIsJoiningByCode(true);
    try {
      const joined = await joinByCodeMutation.mutateAsync(code);
      toast.success(t('Berhasil bergabung dengan {{name}}!', { name: joined.name }));
      setInviteCodeInput('');
      handleSelectColony(joined.id);
    } catch (err: any) {
      toast.error(err?.message || t('Kode undangan tidak valid atau colony tidak ditemukan'));
    } finally {
      setIsJoiningByCode(false);
    }
  };

  const handleAcceptInvitation = async (invite: ColonyInvitation) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleAcceptInvitation(invite),
        t('Terima Undangan'),
        t('Masuk ke Anticeil untuk menerima undangan colony.'),
      );
      return;
    }
    try {
      const res = await acceptInviteMutation.mutateAsync(invite.id);
      const joinedHub: Colony = res?.hub || {
        id: invite.colonyId || invite.serverId || invite.id,
        name: (invite.colonyName || invite.serverName || "Colony"),
        description: invite.colonyDescription,
        initials: (invite.colonyName || invite.serverName || "Colony").slice(0, 2).toUpperCase(),
        iconType: 'initials',
        iconUrl: invite.colonyIconUrl,
        role: 'member',
        membersCount: (invite.membersCount || 1) + 1,
      };

      const updated = colonyInvitations.filter((i) => i.id !== invite.id);
      setColonyInvitations(updated);
      saveStoredColonyInvitations(updated);

      const existing = loadStoredColonies();
      if (!existing.some((h) => h.id === joinedHub.id)) {
        saveStoredColonies([...existing, joinedHub]);
      }

      toast.success(t('Berhasil bergabung dengan {{name}}!', { name: joinedHub.name }));
      handleSelectColony(joinedHub.id);
    } catch (e) {
      console.warn('Backend acceptColonyInvitation call:', e);
      toast.error(t('Gagal menerima undangan colony'));
    }
  };

  const handleRejectInvitation = async (invite: ColonyInvitation) => {
    const updated = colonyInvitations.filter((i) => i.id !== invite.id);
    setColonyInvitations(updated);
    saveStoredColonyInvitations(updated);
    try {
      await rejectInviteMutation.mutateAsync(invite.id);
      toast.info(
        t('Undangan colony {{name}} telah ditolak.', {
          name: invite.colonyName || invite.serverName || t('Colony'),
        }),
      );
    } catch {
      toast.info(
        t('Undangan colony {{name}} telah dihapus.', {
          name: invite.colonyName || invite.serverName || t('Colony'),
        }),
      );
    }
  };

  return {
    handleLeaveColony,
    handleJoinPublic,
    handleJoinByCode,
    handleAcceptInvitation,
    handleRejectInvitation,
  };
}
