import { useState, useEffect, useMemo } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import { buildInviteUrl } from '@/shared/api/colonies/colonies-api';
import type { Colony, ColonyChannel, ColonyInvite, ColonyMember } from '@/core/types';

interface UseChannelInvitesParams {
  channel: ColonyChannel;
  activeColony?: Colony | null;
  members: ColonyMember[];
  t: (key: string, params?: Record<string, any>) => string;
}

function getExpiryIso(code: string) {
  if (code === 'never') return null;
  const msMap: Record<string, number> = {
    '30m': 30 * 60000,
    '1h': 3600000,
    '6h': 6 * 3600000,
    '1d': 86400000,
    '7d': 7 * 86400000,
  };
  return new Date(Date.now() + (msMap[code] || 7 * 86400000)).toISOString();
}

export function useChannelInvites({
  channel,
  activeColony,
  members,
  t,
}: UseChannelInvitesParams) {
  const inviteMutations = {
    createInvite: useMutation({
      mutationFn: (args: Parameters<typeof colonyApi.createInvite>) =>
        colonyApi.createInvite(...args),
    }),
    revokeInvite: useMutation({
      mutationFn: (args: Parameters<typeof colonyApi.revokeInvite>) =>
        colonyApi.revokeInvite(...args),
    }),
    setPauseInvites: useMutation({
      mutationFn: (args: Parameters<typeof colonyApi.setPauseInvites>) =>
        colonyApi.setPauseInvites(...args),
    }),
    inviteUserToServer: useMutation({
      mutationFn: (args: Parameters<typeof colonyApi.inviteUserToServer>) =>
        colonyApi.inviteUserToServer(...args),
    }),
  };

  const createInvite = (...args: Parameters<typeof colonyApi.createInvite>) =>
    inviteMutations.createInvite.mutateAsync(args);
  const revokeInvite = (...args: Parameters<typeof colonyApi.revokeInvite>) =>
    inviteMutations.revokeInvite.mutateAsync(args);
  const setPauseInvites = (...args: Parameters<typeof colonyApi.setPauseInvites>) =>
    inviteMutations.setPauseInvites.mutateAsync(args);
  const inviteUserToServer = (...args: Parameters<typeof colonyApi.inviteUserToServer>) =>
    inviteMutations.inviteUserToServer.mutateAsync(args);
  const colonyId = activeColony?.id || channel.colonyId || 'anticeil';

  const [invites, setInvites] = useState<ColonyInvite[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [pauseDuration, setPauseDuration] = useState('2 hours');
  const [securityPauseInvites, setSecurityPauseInvites] = useState(false);
  const [securityPauseDMs, setSecurityPauseDMs] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const [isInviteFriendsOpen, setIsInviteFriendsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [invitedUserIds, setInvitedUserIds] = useState<Set<string>>(new Set());
  const [isCopiedActiveInvite, setIsCopiedActiveInvite] = useState(false);

  const [isEditLinkOpen, setIsEditLinkOpen] = useState(false);
  const [customExpiry, setCustomExpiry] = useState('7d');
  const [customMaxUses, setCustomMaxUses] = useState(0);

  const primaryCode = useMemo(() => {
    if (invites.length > 0 && invites[0].code) {
      return invites[0].code;
    }
    return activeColony?.inviteCode || '';
  }, [invites, activeColony?.inviteCode]);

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

  const handleCopyInvite = (code: string) => {
    if (!code) return;
    navigator.clipboard.writeText(buildInviteUrl(code));
    setCopiedCode(code);
    toast.success(t('Tautan undangan berhasil disalin!'));
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleCopyActiveInviteUrl = async () => {
    let codeToCopy = primaryCode;
    if (!codeToCopy) {
      try {
        const created = await createInvite(colonyId, {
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
    toast.success(t('Tautan undangan berhasil disalin!'));
    setTimeout(() => setIsCopiedActiveInvite(false), 2000);
  };

  const handleRevoke = async (inviteId: string) => {
    try {
      await revokeInvite(colonyId, inviteId);
      setInvites((prev) => prev.filter((i) => i.id !== inviteId));
      toast.success(t('Undangan berhasil dibatalkan.'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mencabut tautan undangan.'));
    }
  };

  const handleSaveSecurityActions = async () => {
    try {
      const updated = await setPauseInvites(colonyId, {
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

  const handleInviteFriend = async (memberId: string, memberName: string) => {
    try {
      const res = await inviteUserToServer(colonyId, memberId);
      if (res.success || res.alreadyMember || res.alreadyInvited) {
        setInvitedUserIds((prev) => new Set([...prev, memberId]));
        toast.success(res.message || t('Undangan berhasil dikirim ke {{name}}!', { name: memberName }));
      } else {
        toast.error(res.message || t('Gagal mengirim undangan.'));
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengirim undangan.'));
    }
  };

  const handleGenerateNewInvite = async () => {
    const expiresAt = getExpiryIso(customExpiry);

    try {
      const created = await createInvite(colonyId, {
        maxUses: customMaxUses,
        expiresAt,
        channelId: channel.id,
      });
      setInvites((prev) => [created, ...prev.filter((i) => i.id !== created.id)]);
      setIsEditLinkOpen(false);
      toast.success(t('Tautan undangan baru berhasil dibuat!'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal membuat tautan undangan baru.'));
    }
  };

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

  return {
    colonyId,
    invites,
    copiedCode,
    isSecurityModalOpen,
    setIsSecurityModalOpen,
    pauseDuration,
    setPauseDuration,
    securityPauseInvites,
    setSecurityPauseInvites,
    securityPauseDMs,
    setSecurityPauseDMs,
    isPaused,
    isInviteFriendsOpen,
    setIsInviteFriendsOpen,
    searchQuery,
    setSearchQuery,
    invitedUserIds,
    isCopiedActiveInvite,
    isEditLinkOpen,
    setIsEditLinkOpen,
    customExpiry,
    setCustomExpiry,
    customMaxUses,
    setCustomMaxUses,
    handleCopyInvite,
    handleCopyActiveInviteUrl,
    handleRevoke,
    handleSaveSecurityActions,
    handleInviteFriend,
    handleGenerateNewInvite,
    formatRemainingTime,
    filteredMembers,
    customExpiryLabel,
    activeInviteUrl,
  };
}
