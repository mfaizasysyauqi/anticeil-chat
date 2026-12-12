import { useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/core/network/api';
import { useTranslation } from '@/core/i18n/index';
import { profileApi } from '@/features/profile/data/datasources/profile-api';
import type { UserPresenceStatus } from '@/shared/contracts/profile/profile-constants';

export function useUserProfilePresence({ currentUser }: { currentUser: any }) {
  const { t } = useTranslation();
  const [presence, setPresence] = useState<UserPresenceStatus>(() => {
    try {
      return (localStorage.getItem('anticeil_user_presence') as UserPresenceStatus) || 'online';
    } catch {
      return 'online';
    }
  });

  const handleSelectPresence = (newPresence: UserPresenceStatus) => {
    setPresence(newPresence);
    try {
      localStorage.setItem('anticeil_user_presence', newPresence);
      window.dispatchEvent(new CustomEvent('anticeil_presence_change', { detail: newPresence }));
      window.dispatchEvent(
        new CustomEvent('anticeil_presence_socket_emit', {
          detail: { userId: currentUser?.id, status: newPresence },
        }),
      );
    } catch {}

    profileApi.updateProfile({ customStatus: newPresence }).catch(() => {});
    api.put('/v1/users/me/presence', { status: newPresence }).catch(() => {});

    if (newPresence === 'online') {
      import('@/features/user-settings/data/datasources/user-settings-api')
        .then(({ userSettingsApi }) => {
          const ap = userSettingsApi.getCachedSettings()?.activityPrivacy;
          if (ap?.shareMyActivity === false || ap?.shareWhenOnline === false) {
            return;
          }
          return import('@/features/notifications/api/notifications-api').then(({ notificationsApi }) =>
            notificationsApi.emitActivityNotification({ activityType: 'friend_online' }),
          );
        })
        .catch(() => {});
    }

    toast.success(
      t('Status diubah menjadi: {{status}}', {
        status:
          newPresence === 'online'
            ? t('Online')
            : newPresence === 'idle'
              ? t('AFK')
              : newPresence === 'dnd'
                ? t('Jangan Ganggu')
                : t('Offline'),
      }),
    );
  };

  return { presence, setPresence, handleSelectPresence };
}
