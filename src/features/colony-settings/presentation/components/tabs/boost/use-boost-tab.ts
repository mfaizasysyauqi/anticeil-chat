import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import { useMutation } from '@tanstack/react-query';
import confetti from 'canvas-confetti';
import { uploadMediaToR2, isAnimatedGifUrl } from '@/shared/utils/upload';
import { toast } from 'sonner';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import type { Colony } from '@/core/types';
import type { ColonyBoostStatus } from '@/shared/contracts/colonies/colony';

interface UseBoostTabParams {
  activeColony: Colony;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onClose?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
  boostTier: number;
  setBoostsCount: Dispatch<SetStateAction<number>>;
  setBoostTier: Dispatch<SetStateAction<number>>;
  setBoostStatus: Dispatch<SetStateAction<ColonyBoostStatus | null>>;
  serverBannerUrl: string;
  setServerBannerUrl: Dispatch<SetStateAction<string>>;
  inviteBackgroundUrl: string;
  setInviteBackgroundUrl: Dispatch<SetStateAction<string>>;
  pendingServerBannerFile: File | null;
  setPendingServerBannerFile: Dispatch<SetStateAction<File | null>>;
  pendingInviteBgFile: File | null;
  setPendingInviteBgFile: Dispatch<SetStateAction<File | null>>;
  customInviteVanity: string;
  showBoostProgressBar: boolean;
  setIsBoostingServer: Dispatch<SetStateAction<boolean>>;
  setIsSaving: Dispatch<SetStateAction<boolean>>;
}

export function useBoostTab({
  activeColony,
  onUpdateColony,
  onClose,
  t,
  boostTier,
  setBoostsCount,
  setBoostTier,
  setBoostStatus,
  serverBannerUrl,
  setServerBannerUrl,
  inviteBackgroundUrl,
  setInviteBackgroundUrl,
  pendingServerBannerFile,
  setPendingServerBannerFile,
  pendingInviteBgFile,
  setPendingInviteBgFile,
  customInviteVanity,
  showBoostProgressBar,
  setIsBoostingServer,
  setIsSaving,
}: UseBoostTabParams) {
  const handleBoostImageSelect = (
    e: ChangeEvent<HTMLInputElement>,
    kind: 'server' | 'invite',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error(t('Ukuran file maksimal 10 MB.'));
      e.target.value = '';
      return;
    }
    const isGif = file.type === 'image/gif' || isAnimatedGifUrl(file.name);
    if (isGif && boostTier < 2) {
      toast.error(t('Banner animasi (GIF) membutuhkan Colony Boost Level 2.'));
      e.target.value = '';
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    if (kind === 'server') {
      setPendingServerBannerFile(file);
      setServerBannerUrl(previewUrl);
      toast.success(t('Colony Banner berhasil dipilih!'));
    } else {
      setPendingInviteBgFile(file);
      setInviteBackgroundUrl(previewUrl);
      toast.success(t('Invite Background berhasil dipilih!'));
    }
    e.target.value = '';
  };

  const boostMutation = useMutation({
    mutationFn: async () => {
      const res = await colonyApi.boostHub(activeColony.id);
      const status = await colonyApi.getBoostStatus(activeColony.id).catch(() => null);
      return { res, status };
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      let finalServerBannerUrl = serverBannerUrl;
      if (pendingServerBannerFile) {
        const uploaded = await uploadMediaToR2(pendingServerBannerFile, undefined, {
          scope: 'colony',
          colonyId: activeColony.id,
        });
        if (uploaded.url) finalServerBannerUrl = uploaded.url;
      }

      let finalInviteBgUrl = inviteBackgroundUrl;
      if (pendingInviteBgFile) {
        const uploaded = await uploadMediaToR2(pendingInviteBgFile, undefined, {
          scope: 'colony',
          colonyId: activeColony.id,
        });
        if (uploaded.url) finalInviteBgUrl = uploaded.url;
      }

      const updates: Partial<Colony> = { showBoostProgressBar };
      if (pendingServerBannerFile || finalServerBannerUrl !== (activeColony.serverBannerUrl || '')) {
        updates.serverBannerUrl = finalServerBannerUrl || '';
      }
      if (pendingInviteBgFile || finalInviteBgUrl !== (activeColony.inviteBackgroundUrl || '')) {
        updates.inviteBackgroundUrl = finalInviteBgUrl || '';
      }
      if (customInviteVanity !== (activeColony.customInviteVanity || '')) {
        updates.customInviteVanity = customInviteVanity;
      }

      await onUpdateColony(activeColony.id, updates);
    },
  });

  const handleBoost = async () => {
    setIsBoostingServer(true);
    try {
      const { res, status } = await boostMutation.mutateAsync();
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
      setBoostsCount(res.boostsCount);
      setBoostTier(res.boostTier);
      if (status) setBoostStatus(status as ColonyBoostStatus);
      await onUpdateColony(activeColony.id, {
        boostsCount: res.boostsCount,
        boostTier: res.boostTier,
      });
      toast.success(
        t('Colony berhasil di-boost! Sekarang di Tingkat {{tier}}', { tier: res.boostTier }),
      );
    } catch (err: any) {
      toast.error(err?.message || t('Gagal melakukan boost colony.'));
    } finally {
      setIsBoostingServer(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await saveMutation.mutateAsync();
      setPendingServerBannerFile(null);
      setPendingInviteBgFile(null);
      toast.success(t('Pengaturan Boost Perks berhasil disimpan!'));
      onClose?.();
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menyimpan pengaturan Boost Perks.'));
    } finally {
      setIsSaving(false);
    }
  };

  return {
    handleBoostImageSelect,
    handleBoost,
    handleSave,
  };
}
