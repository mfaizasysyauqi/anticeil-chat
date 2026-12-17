import { useMutation } from '@tanstack/react-query';
import { type Dispatch, type SetStateAction } from 'react';
import { securityApi } from '@/shared/api/user-settings/security-api';
import { toast } from 'sonner';
import type { ColonyMember } from '@/core/types';

interface UseProfileMutationsParams {
  currentUser: any;
  setMembers: Dispatch<SetStateAction<ColonyMember[]>>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useProfileMutations({ currentUser, setMembers, t }: UseProfileMutationsParams) {
  const updateName = useMutation({
    mutationFn: async (d: { firstName?: string; lastName?: string; displayName?: string }) => {
      const nextName = (d.displayName || `${d.firstName || ''} ${d.lastName || ''}`).trim();
      const data = await securityApi.updateDisplayName(nextName);
      const fullName = data.displayName || nextName;

      setMembers((prev) =>
        prev.map((m) =>
          m.id === currentUser?.id || m.email === currentUser?.email
            ? { ...m, name: fullName }
            : m,
        ),
      );

      toast.success(
        data.reverted
          ? t('Nama tampilan dikembalikan ke "{{name}}" (berlaku masa tunggu 14 hari dari sekarang).', {
              name: fullName,
            })
          : t('Nama tampilan berhasil diperbarui menjadi {{name}}! 🎉', { name: fullName }),
      );

      return data;
    },
    onError: (err: any) => {
      toast.error(err?.message || t('Gagal mengubah nama tampilan.'));
    },
  });

  const updateUsername = useMutation({
    mutationFn: async (d: { username: string }) => {
      const data = await securityApi.updateUsername(d.username);
      const nextHandle = data.username || d.username;

      setMembers((prev) =>
        prev.map((m) =>
          m.id === currentUser?.id || m.email === currentUser?.email
            ? { ...m, username: nextHandle }
            : m,
        ),
      );

      toast.success(
        data.reverted
          ? t('Username dikembalikan ke @{{username}} (berlaku masa tunggu 14 hari sejak perubahan terakhir).', {
              username: nextHandle,
            })
          : t('Username berhasil diperbarui menjadi @{{value}}! 🎉', { value: nextHandle }),
      );

      return data;
    },
    onError: (err: any) => {
      toast.error(err?.message || t('Gagal mengubah username.'));
    },
  });

  return {
    updateNameMutation: {
      isPending: updateName.isPending,
      mutateAsync: updateName.mutateAsync,
    },
    updateUsernameMutation: {
      isPending: updateUsername.isPending,
      mutateAsync: updateUsername.mutateAsync,
    },
  };
}
