import { useEffect, useState } from 'react';
import type { OpenUserProfilePopupDetail } from '@/features/profile/index';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';

export function useProfilePopup({
  activeChannel,
  activeDmUserId,
  activeDmMember,
}: {
  activeChannel: ColonyChannel | null;
  activeDmUserId?: string | null;
  activeDmMember?: any;
}) {
  const [profilePopupState, setProfilePopupState] = useState<{
    channelId?: string | null;
    detail: OpenUserProfilePopupDetail;
  } | null>(null);

  const profilePopup =
    profilePopupState &&
    (profilePopupState.detail.source !== 'dm-header' ||
      profilePopupState.channelId === activeChannel?.id)
      ? profilePopupState.detail
      : null;

  useEffect(() => {
    const onOpenProfile = (e: Event) => {
      const detail = (e as CustomEvent<OpenUserProfilePopupDetail>).detail;
      if (!detail?.userId) return;
      setProfilePopupState((prev) => {
        if (
          detail.toggle &&
          prev &&
          String(prev.detail.userId) === String(detail.userId) &&
          prev.detail.source === detail.source
        ) {
          return null;
        }
        return { channelId: activeChannel?.id, detail };
      });
    };

    const onToggleDmProfile = () => {
      if (!activeDmUserId) return;
      setProfilePopupState((prev) => {
        if (
          prev &&
          prev.detail.source === 'dm-header' &&
          prev.channelId === activeChannel?.id &&
          String(prev.detail.userId) === String(activeDmUserId)
        ) {
          return null;
        }
        return {
          channelId: activeChannel?.id,
          detail: {
            userId: activeDmUserId,
            member: activeDmMember,
            anchor: 'top-right',
            source: 'dm-header',
          },
        };
      });
    };

    const onCloseAll = () => setProfilePopupState(null);

    window.addEventListener('anticeil:open-user-profile', onOpenProfile);
    window.addEventListener('anticeil:toggle-dm-profile', onToggleDmProfile);
    window.addEventListener('anticeil:close-all-modals', onCloseAll);
    return () => {
      window.removeEventListener('anticeil:open-user-profile', onOpenProfile);
      window.removeEventListener('anticeil:toggle-dm-profile', onToggleDmProfile);
      window.removeEventListener('anticeil:close-all-modals', onCloseAll);
    };
  }, [activeDmUserId, activeDmMember, activeChannel?.id]);

  useEffect(() => {
    const isDmHeaderOpen = Boolean(
      profilePopup &&
        profilePopup.source === 'dm-header' &&
        activeDmUserId &&
        String(profilePopup.userId) === String(activeDmUserId),
    );
    window.dispatchEvent(
      new CustomEvent('anticeil:dm-profile-open-changed', { detail: isDmHeaderOpen }),
    );
  }, [profilePopup, activeDmUserId]);

  return { profilePopup, setProfilePopupState };
}
