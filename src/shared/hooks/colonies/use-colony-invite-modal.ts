import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import type { Colony } from '@/core/types';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import { toast } from 'sonner';

interface UseColonyInviteModalOptions {
  activeColony: Colony | undefined;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useColonyInviteModal({ activeColony, t }: UseColonyInviteModalOptions) {
  const { mutateAsync: inviteUserAsync } = useMutation({
    mutationFn: (args: Parameters<typeof colonyApi.inviteUserToServer>) =>
      colonyApi.inviteUserToServer(...args),
  });
  const inviteUserToServer = (...args: Parameters<typeof colonyApi.inviteUserToServer>) =>
    inviteUserAsync(args);
  // Server Invite Modal
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteUsername, setInviteUsername] = useState('');
  const [isInvitingUsername, setIsInvitingUsername] = useState(false);
  const [userNotFound, setUserNotFound] = useState<string | null>(null);

  // Invite by Username / User Selection (Sends pending server invitation, no auto-join)
  const handleInviteByUsername = async (
    targetOrEvent?: React.FormEvent | string,
    targetUserId?: string,
  ): Promise<boolean | void> => {
    if (targetOrEvent && typeof targetOrEvent !== 'string' && 'preventDefault' in targetOrEvent) {
      targetOrEvent.preventDefault();
    }
    const rawUser = typeof targetOrEvent === 'string' ? targetOrEvent.trim().replace(/^@/, '') : inviteUsername.trim().replace(/^@/, '');
    if (!rawUser && !targetUserId) {
      toast.error(t('Masukkan username yang ingin diundang'));
      return false;
    }

    const currentHubId = activeColony?.id;
    if (!currentHubId) {
      toast.error(t('Colony tidak valid.'));
      return false;
    }

    try {
      setIsInvitingUsername(true);
      setUserNotFound(null);
      const res = await inviteUserToServer(currentHubId, targetUserId, rawUser);
      if (res.alreadyMember) {
        toast.info(res.message || t(`Pengguna sudah menjadi anggota server ini.`));
        return true;
      }
      if (res.alreadyInvited) {
        toast.info(res.message || t(`Undangan sudah pernah dikirim ke pengguna ini.`));
        return true;
      }
      if (res.success) {
        toast.success(res.message || t(`Undangan ke server berhasil dikirim! 📩`));
        setInviteUsername('');
        setUserNotFound(null);
        return true;
      }
      setUserNotFound(rawUser);
      toast.error(res.message || t('Pengguna tidak ditemukan.'));
      return false;
    } catch (err) {
      console.error('Invite by username failed', err);
      setUserNotFound(rawUser);
      toast.error(t('Gagal mengundang pengguna. Silakan coba lagi.'));
      return false;
    } finally {
      setIsInvitingUsername(false);
    }
  };

  return {
    isInviteOpen,
    setIsInviteOpen,
    inviteUsername,
    setInviteUsername,
    isInvitingUsername,
    userNotFound,
    handleInviteByUsername,
  };
}
