import { appPathname } from '@/shared/utils/app-base';
import { useEffect, useRef } from 'react';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import { channelsApi as channelApi } from '@/shared/api/channels/channels-api';
import { translate as t } from '@/core/i18n/index';
import { subscriptionsApi } from '@/shared/api/billing/subscriptions-api';;
import { friendsApi } from '@/shared/api/friends/friends-api';
import { DEFAULT_COLONIES, DUMMY_COLONY_IDS, saveStoredColonies, getDmChannelId, loadStoredDmChannels, saveStoredDmChannels, getClosedDmIds, setClosedDmId } from '@/features/chat/data/chat-defaults';
import { authenticationSession } from '@/shared/hooks/chat-init.shared';
import { SERVER_UNREAD_COUNTS_ENABLED } from '@/shared/hooks/chat-init.shared';
import type { UseChatInitLoaderProps } from '@/features/chat/presentation/hooks/chat-init-loader-types';

export function useChatHydration(props: UseChatInitLoaderProps) {
  const { currentUser, activeColonyId, setChannels, setMembers, setColonies, setActiveColonyId, setActiveChannelId, setActiveCallChannelId, setIsCallPiP, setSelectedAntAppId, setIsAntAppOpen, setSubscriptionPlan, setUnreadCounts } = props;
  const lastHydratedAuthRef = useRef<string | null>(null);

  // 1. Hydrate channels, colonies, friends, and unread counts on mount AND after login/account switch
  useEffect(() => {
    let mounted = true;
    const token = authenticationSession.getToken();
    const uid = currentUser?.id || authenticationSession.getUser()?.id || '';
    if (!authenticationSession.hasSession()) {
      if (lastHydratedAuthRef.current !== 'anon') {
        lastHydratedAuthRef.current = 'anon';
        setChannels([]);
        setMembers([]);
        setColonies(DEFAULT_COLONIES);
        setActiveColonyId('anticeil');
        setActiveChannelId('');
      }
      return;
    }

    const authKey = `${uid || 'session'}:${token ? token.slice(-16) : 'cookie'}`;
    if (lastHydratedAuthRef.current === authKey) return;

    const loadData = async () => {
      try {
        const currentProjectId = authenticationSession.getProjectId();
        const effectiveUser = currentUser || authenticationSession.getUser();
        const [channelsRes, membersRes, hubsRes, friendsRes, subRes] =
          await Promise.all([
            channelApi.getChannels(),
            colonyApi.getMembers(currentProjectId || undefined),
            colonyApi.getColonies(effectiveUser?.id),
            friendsApi.getFriends(effectiveUser?.id).catch(() => []),
            subscriptionsApi.getSubscription().catch(() => null),
          ]);
        if (mounted) {
          lastHydratedAuthRef.current = authKey;
          if (subRes && typeof (subRes as any).planId === 'string') {
            setSubscriptionPlan?.((subRes as any).planId);
          } else if (subRes && typeof (subRes as any).plan === 'string') {
            setSubscriptionPlan?.((subRes as any).plan);
          }
          if (setUnreadCounts && effectiveUser?.id && SERVER_UNREAD_COUNTS_ENABLED) {
            import('@/core/network/api').then(({ api }) =>
              api.get<any>(`/v1/colony/unread-counts?userId=${encodeURIComponent(effectiveUser.id)}`)
                .then((res) => {
                  if (mounted && res?.unreadCounts) {
                    setUnreadCounts(res.unreadCounts);
                  }
                })
                .catch(() => {})
            );
          }
          if (Array.isArray(channelsRes)) {
            const storedDms = loadStoredDmChannels();
            const effectiveUser = currentUser || authenticationSession.getUser();
            if (Array.isArray(friendsRes) && effectiveUser?.id) {
              const closedDmIds = getClosedDmIds();
              friendsRes.forEach((f: any) => {
                if (!f || !f.id || f.id === effectiveUser.id) return;
                const canonicalDmId = getDmChannelId(effectiveUser.id, f.id);
                if (closedDmIds.has(canonicalDmId)) return;
                const alreadyExists = storedDms.some(
                  (c) => c.id === canonicalDmId || c.dmUserId === f.id || c.id === `dm-${f.id}`,
                );
                const dmAvatar = f.avatar || f.imageUrl || null;
                if (!alreadyExists) {
                  const dmName = f.name || f.username || 'Direct Message';
                  storedDms.push({
                    id: canonicalDmId,
                    name: dmName,
                    username: f.username || null,
                    description: t('Percakapan langsung dengan {{name}}', { name: dmName }),
                    category: 'DIRECT MESSAGES',
                    colonyId: 'anticeil',
                    isDirectMessage: true,
                    dmUserId: f.id,
                    avatar: dmAvatar,
                    recipientAvatar: dmAvatar,
                    type: 'text',
                  } as any);
                } else {
                  const existingDm = storedDms.find(
                    (c) => c.id === canonicalDmId || c.dmUserId === f.id || c.id === `dm-${f.id}`,
                  );
                  if (existingDm) {
                    if (f.username && !(existingDm as any).username) {
                      (existingDm as any).username = f.username;
                    }
                    if (dmAvatar && !existingDm.avatar) {
                      existingDm.avatar = dmAvatar;
                      existingDm.recipientAvatar = dmAvatar;
                    }
                  }
                }
              });
              saveStoredDmChannels(storedDms);
            }

            // Sync server-persisted group DMs for effective user
            channelsRes.forEach((c: any) => {
              if (c.isGroupDm || (c.category === 'DIRECT MESSAGES' && c.id?.startsWith('gdm-'))) {
                const isMember =
                  !c.dmUserIds ||
                  !effectiveUser?.id ||
                  c.dmUserIds.includes(effectiveUser.id) ||
                  c.ownerId === effectiveUser.id;
                if (isMember && !storedDms.some((d) => d.id === c.id)) {
                  storedDms.push(c);
                }
              }
            });
            saveStoredDmChannels(storedDms);

            const serverChannels = channelsRes.filter(
              (c) =>
                c.category !== 'DIRECT MESSAGES' && !c.id.startsWith('dm-') && !c.id.startsWith('gdm-'),
            );
            const mergedAllChannels = [...storedDms, ...serverChannels];
            setChannels(mergedAllChannels);

            const pathParts = appPathname().split('/').filter(Boolean);
            const pathChannelId =
              pathParts[0] === 'channels'
                ? pathParts[1] === '@me'
                  ? pathParts[2]
                  : pathParts[2]
                : null;
            const targetChannelParam =
              pathChannelId ||
              new URLSearchParams(window.location.search).get('channel');
            const targetActivityParam = new URLSearchParams(
              window.location.search,
            ).get('activity');
            if (targetActivityParam && !targetChannelParam) {
              const normalizedAct =
                targetActivityParam === 'youtube'
                  ? 'watch-together'
                  : targetActivityParam;
              setSelectedAntAppId(normalizedAct);
              setIsAntAppOpen(true);
            }
            if (targetChannelParam) {
              const decodedParam = decodeURIComponent(targetChannelParam);
              const lowerParam = decodedParam.toLowerCase();
              const targetUsername = lowerParam.replace(/^@/, '');
              let matchedChannel = mergedAllChannels.find(
                (c) => c.id === decodedParam || c.id.toLowerCase() === lowerParam,
              );
              if (!matchedChannel && !lowerParam.startsWith('dm-') && !lowerParam.startsWith('gdm-')) {
                matchedChannel = mergedAllChannels.find(
                  (c) =>
                    c.category === 'DIRECT MESSAGES' &&
                    (((c as any).username && String((c as any).username).toLowerCase() === targetUsername) ||
                      (c.name && c.name.toLowerCase().replace(/\s+/g, '') === targetUsername)),
                );
                if (!matchedChannel && Array.isArray(friendsRes) && effectiveUser?.id) {
                  const matchedFriend = friendsRes.find(
                    (f: any) =>
                      (f.username && f.username.toLowerCase() === targetUsername) ||
                      (f.email && f.email.split('@')[0].toLowerCase() === targetUsername),
                  );
                  if (matchedFriend) {
                    const canonicalDmId = getDmChannelId(effectiveUser.id, matchedFriend.id);
                    const dmName = matchedFriend.name || matchedFriend.username || 'Direct Message';
                    const dmAvatar = matchedFriend.avatar || matchedFriend.imageUrl || null;
                    matchedChannel = {
                      id: canonicalDmId,
                      name: dmName,
                      username: matchedFriend.username || null,
                      description: t('Percakapan langsung dengan {{name}}', { name: dmName }),
                      category: 'DIRECT MESSAGES',
                      colonyId: 'anticeil',
                      isDirectMessage: true,
                      dmUserId: matchedFriend.id,
                      avatar: dmAvatar,
                      recipientAvatar: dmAvatar,
                      type: 'text',
                    } as any;
                    setClosedDmId(canonicalDmId, false);
                    setChannels((prev) => {
                      if (prev.some((c) => c.id === canonicalDmId)) return prev;
                      const next = [matchedChannel!, ...prev];
                      saveStoredDmChannels(next.filter((c) => c.category === 'DIRECT MESSAGES'));
                      return next;
                    });
                  }
                }
              }
              if (matchedChannel) {
                setActiveChannelId(matchedChannel.id);
                if (matchedChannel.type === 'voice') {
                  setActiveCallChannelId(matchedChannel.id);
                  setIsCallPiP(false);
                }
              }
            } else if (
              mergedAllChannels.length > 0 &&
              activeColonyId &&
              activeColonyId !== 'anticeil'
            ) {
              const generalCh = mergedAllChannels.find(
                (c) => (c.colonyId || 'anticeil') === activeColonyId && c.name === 'general'
              );
              const firstTextChannel =
                generalCh ||
                mergedAllChannels.find(
                  (c) =>
                    (c.colonyId || 'anticeil') === activeColonyId &&
                    (c.type === 'text' || !c.type) &&
                    !c.isDirectMessage,
                ) ||
                mergedAllChannels.find(
                  (c) => (c.colonyId || 'anticeil') === activeColonyId,
                );
              if (firstTextChannel) {
                setActiveChannelId((curr) => curr || firstTextChannel.id);
              }
            }
          }
          if (Array.isArray(membersRes)) {
            setMembers(membersRes);
          }
          if (Array.isArray(hubsRes)) {
            setColonies(() => {
              const home =
                hubsRes.find((h) => h.id === 'anticeil') || DEFAULT_COLONIES[0];
              const userColonies = [
                home,
                ...hubsRes.filter((s) => s.id !== 'anticeil' && !DUMMY_COLONY_IDS.has(s.id)),
              ];
              saveStoredColonies(userColonies);
              return userColonies;
            });
          }
        }
      } catch (err) {
        console.warn('Initial community load fallback', err);
      }
    };
    loadData();

    return () => {
      mounted = false;
    };
  }, [currentUser?.id]);
}
