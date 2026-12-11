import { useEffect } from 'react';
import { translate as t } from '@/core/i18n/index';
import { friendsApi } from '@/features/friends/index';
import { getDmChannelId, saveStoredDmChannels, getClosedDmIds } from '@/features/chat/data/chat-defaults';
import { authenticationSession } from '@/features/chat/presentation/hooks/chat-init.shared';
import type { UseChatInitLoaderProps } from '@/features/chat/presentation/hooks/chat-init-loader-types';

export function useFriendDmSync(props: UseChatInitLoaderProps) {
  const { currentUser, setChannels, setActiveChannelId } = props;

  // 4. Dynamically synchronize accepted friends into direct message channels
  useEffect(() => {
    const syncFriendsToDm = (friendsList?: any[]) => {
      const effectiveUser = currentUser || authenticationSession.getUser();
      if (!effectiveUser?.id) return;

      const processFriends = (friends: any[]) => {
        if (!Array.isArray(friends) || friends.length === 0) return;
        const closedDmIds = getClosedDmIds();
        setChannels((prev) => {
          let hasChange = false;
          const updated = [...prev];
          friends.forEach((f) => {
            if (!f || !f.id || f.id === effectiveUser.id) return;
            const canonicalDmId = getDmChannelId(effectiveUser.id, f.id);
            if (closedDmIds.has(canonicalDmId)) return;
            const exists = updated.some(
              (c) => c.id === canonicalDmId || c.dmUserId === f.id || c.id === `dm-${f.id}`,
            );
            if (!exists) {
              const dmName = f.name || f.username || 'Direct Message';
              updated.unshift({
                id: canonicalDmId,
                name: dmName,
                description: t('Percakapan langsung dengan {{name}}', { name: dmName }),
                category: 'DIRECT MESSAGES',
                colonyId: 'anticeil',
                isDirectMessage: true,
                dmUserId: f.id,
                type: 'text',
              });
              hasChange = true;
            }
          });
          if (hasChange) {
            saveStoredDmChannels(updated.filter((c) => c.category === 'DIRECT MESSAGES'));
            return updated;
          }
          return prev;
        });
      };

      if (friendsList) {
        processFriends(friendsList);
      } else {
        friendsApi.getFriends().then(processFriends).catch(() => {});
      }
    };

    syncFriendsToDm();

    const handleFriendsUpdated = (e: any) => {
      syncFriendsToDm(e?.detail);
    };
    const handleFriendRemoved = (e: any) => {
      const removedId = e?.detail?.friendId;
      if (!removedId) return;
      setChannels((prev) => {
        const next = prev.filter(
          (c) =>
            !(
              !c.isGroupDm &&
              !c.id?.startsWith('gdm-') &&
              (c.category === 'DIRECT MESSAGES' || c.isDirectMessage || c.id?.startsWith('dm-')) &&
              (c.dmUserId === removedId || c.id === `dm-${removedId}` || c.id.includes(removedId))
            ),
        );
        if (next.length !== prev.length) {
          saveStoredDmChannels(next.filter((c) => c.category === 'DIRECT MESSAGES'));
        }
        return next;
      });
      setActiveChannelId((curr) =>
        curr && (curr === `dm-${removedId}` || curr.includes(removedId)) ? '' : curr,
      );
    };
    window.addEventListener('anticeil_friends_updated', handleFriendsUpdated);
    window.addEventListener('anticeil_friend_removed', handleFriendRemoved);
    return () => {
      window.removeEventListener('anticeil_friends_updated', handleFriendsUpdated);
      window.removeEventListener('anticeil_friend_removed', handleFriendRemoved);
    };
  }, [currentUser?.id, setChannels]);
}
