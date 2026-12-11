import { useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { securityApi } from '@/features/user-settings/data/datasources/security-api';
import { toast } from 'sonner';
import type { ColonyMember } from '@/features/chat/domain/entities/chat-types';

interface UseProfileMutationsParams {
  currentUser: any;
  setMembers: Dispatch<SetStateAction<ColonyMember[]>>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useProfileMutations({ currentUser, setMembers, t }: UseProfileMutationsParams) {
  const [isSavingDisplayName, setIsSavingDisplayName] = useState(false);
  const [isSavingUsername, setIsSavingUsername] = useState(false);

  const updateNameMutation = useMemo(
    () => ({
      isPending: isSavingDisplayName,
      mutateAsync: async (d: { firstName?: string; lastName?: string; displayName?: string }) => {
        const nextName = (d.displayName || `${d.firstName || ''} ${d.lastName || ''}`).trim();
        setIsSavingDisplayName(true);
        try {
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
        } catch (err: any) {
          toast.error(err?.message || t('Gagal mengubah nama tampilan.'));
          throw err;
        } finally {
          setIsSavingDisplayName(false);
        }
      },
    }),
    [isSavingDisplayName, currentUser?.id, currentUser?.email, setMembers, t],
  );

  const updateUsernameMutation = useMemo(
    () => ({
      isPending: isSavingUsername,
      mutateAsync: async (d: { username: string }) => {
        setIsSavingUsername(true);
        try {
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
        } catch (err: any) {
          toast.error(err?.message || t('Gagal mengubah username.'));
          throw err;
        } finally {
          setIsSavingUsername(false);
        }
      },
    }),
    [isSavingUsername, currentUser?.id, currentUser?.email, setMembers, t],
  );

  return { updateNameMutation, updateUsernameMutation };
}
