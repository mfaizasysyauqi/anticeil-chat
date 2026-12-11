import { useEffect, useRef } from 'react';
import { useChatHydration } from './use-chat-hydration';
import { useFriendDmSync } from './use-friend-dm-sync';
import { colonyApi } from '../chat-api';
import { translate as t } from '@/core/i18n';
import { extractInviteCode, getSafeStoredPendingInvite } from '@/features/colonies/api/colonies-api';
import { autoDownloadChannelMedia } from '@/shared/media/media-vault';
import { getDmChannelId, saveStoredDmChannels } from '../chat-defaults';
import { authenticationSession } from './chat-init.shared';
import type {
  Colony,
  ColonyChannel,
  ColonyMember,
  ColonyMessage,
  ColonyThread,
  ColonyChannelNotification,
} from '../chat-types';


export interface UseChatInitLoaderProps {
  currentUser: any;
  activeColonyId: string;
  activeChannelId: string;
  colonyChannels: ColonyChannel[];
  members: ColonyMember[];
  activeCallCounts: Record<string, number>;
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  setMembers: React.Dispatch<React.SetStateAction<ColonyMember[]>>;
  setColonies: React.Dispatch<React.SetStateAction<Colony[]>>;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: React.Dispatch<React.SetStateAction<string>>;
  setActiveCallChannelId: (id: string | null) => void;
  setIsCallPiP: (pip: boolean) => void;
  setSelectedActivityAppId: (appId: string | null) => void;
  setIsActivityOpen: (open: boolean) => void;
  setMessagesMap: React.Dispatch<
    React.SetStateAction<Record<string, ColonyMessage[]>>
  >;
  setPinnedMessages: React.Dispatch<React.SetStateAction<ColonyMessage[]>>;
  setChannelNotification: (notif: ColonyChannelNotification) => void;
  setChannelThreads: React.Dispatch<React.SetStateAction<ColonyThread[]>>;
  setThreadsMap: React.Dispatch<
    React.SetStateAction<Record<string, ColonyThread[]>>
  >;
  setSubscriptionPlan?: (plan: string) => void;
  setUnreadCounts?: React.Dispatch<React.SetStateAction<Record<string, number | string>>>;
  handleJoinColony: (inviteCode: string) => void;
  onOpenInvitePreview?: (inviteCode: string) => void;
}

export function useChatInitLoader(props: UseChatInitLoaderProps) {
  const {
  currentUser,
  activeColonyId,
  activeChannelId,
  colonyChannels,
  members,
  activeCallCounts: _activeCallCounts,
  setChannels,
  setMembers,
  setActiveChannelId,
  setActiveCallChannelId,
  setIsCallPiP,
  setSelectedActivityAppId,
  setIsActivityOpen,
  setMessagesMap,
  setPinnedMessages,
  setChannelNotification,
  setChannelThreads,
  setThreadsMap,
  handleJoinColony,
  onOpenInvitePreview,
} = props;
  useChatHydration(props);
  useFriendDmSync(props);
  const initialTargetChannelRef = useRef<string | null>(null);
  if (initialTargetChannelRef.current === null && typeof window !== 'undefined') {
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const pathChannel =
      pathParts[0] === 'channels'
        ? pathParts[1] === '@me'
          ? pathParts[2]
          : pathParts[2]
        : null;
    initialTargetChannelRef.current =
      new URLSearchParams(window.location.search).get('channel') || pathChannel || null;
  }


  // 1a. Initial URL Invite & Activity Params
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteParam =
      params.get('invite') ||
      extractInviteCode(window.location.href) ||
      getSafeStoredPendingInvite();
    const activityParam = params.get('activity');
    if (activityParam) {
      setSelectedActivityAppId(activityParam);
      setIsActivityOpen(true);
    }
    if (inviteParam) {
      if (onOpenInvitePreview) {
        onOpenInvitePreview(inviteParam);
      } else if (authenticationSession.getToken()) {
        handleJoinColony(inviteParam);
      }
    }
  }, []);

  // 1b. Post-login auto-join for pending invites & family links
  useEffect(() => {
    const uid = currentUser?.id || authenticationSession.getUser()?.id;
    if (!uid) return;
    try {
      const shouldAutoJoin = sessionStorage.getItem('anticeil_auto_join_invite') === '1';
      const pendingCode =
        getSafeStoredPendingInvite() ||
        extractInviteCode(window.location.href);
      if (shouldAutoJoin && pendingCode) {
        sessionStorage.removeItem('anticeil_auto_join_invite');
        sessionStorage.removeItem('anticeil_pending_invite');
        handleJoinColony(pendingCode);
      }

      const urlParams = new URLSearchParams(window.location.search);
      const urlFamilyCode =
        urlParams.get('family_code') ||
        (window.location.pathname.toLowerCase().startsWith('/family-pair') ? urlParams.get('code') : null);
      const pendingFamilyCode = (
        urlFamilyCode ||
        sessionStorage.getItem('anticeil_pending_family_code') ||
        ''
      )
        .trim()
        .toUpperCase();

      if (pendingFamilyCode) {
        sessionStorage.setItem('anticeil_pending_family_code', pendingFamilyCode);
        if (urlFamilyCode || window.location.pathname.toLowerCase().startsWith('/family-pair')) {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('family_code');
          if (window.location.pathname.toLowerCase().startsWith('/family-pair')) {
            cleanUrl.searchParams.delete('code');
            cleanUrl.pathname = '/applications';
          }
          window.history.replaceState({}, document.title, cleanUrl.pathname + cleanUrl.search);
        }
        window.setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent('anticeil_open_user_settings', { detail: { section: 'account-family' } }),
          );
        }, 120);
      }
    } catch {}
  }, [currentUser?.id]);

  // 2. Load Messages, Pins, Notifications & Threads when Active Channel Changes
  useEffect(() => {
    if (!activeChannelId) return;
    let mounted = true;
    const loadChannelData = async () => {
      try {
        const [msgs, pins, notif, ths] = await Promise.all([
          colonyApi.getMessages(activeChannelId),
          colonyApi.getPinnedMessages(activeChannelId),
          colonyApi.getChannelNotification(activeChannelId),
          colonyApi.getThreads(activeChannelId),
        ]);
        if (mounted) {
          if (msgs) {
            setMessagesMap((prev) => ({
              ...prev,
              [activeChannelId]: msgs,
            }));
            autoDownloadChannelMedia(msgs);
          }
          if (pins) {
            setPinnedMessages(pins);
          }
          if (notif) {
            setChannelNotification(notif);
          }
          if (ths) {
            setChannelThreads(ths);
            setThreadsMap((prev) => ({ ...prev, [activeChannelId]: ths }));
          }
        }
      } catch (err) {
        console.warn('Failed to load channel data', activeChannelId, err);
      }
    };
    loadChannelData();
    return () => {
      mounted = false;
    };
  }, [activeChannelId]);

  // 3. Canonicalize DM channel ID when opened with legacy single-user id (e.g. ?channel=dm-userId)
  useEffect(() => {
    if (!currentUser?.id || !activeChannelId?.startsWith('dm-')) return;
    const parts = activeChannelId.slice(3).split('-').filter(Boolean);
    if (parts.length === 1 && parts[0] && parts[0] !== currentUser.id) {
      const otherUserId = parts[0];
      const canonicalId = getDmChannelId(currentUser.id, otherUserId);
      const otherMember = members.find((m) => m.id === otherUserId);
      const dmName =
        otherMember?.name || otherMember?.username || 'Direct Message';

      setChannels((prev) => {
        const exists = prev.some((c) => c.id === canonicalId);
        if (exists) return prev;
        const newDm: ColonyChannel = {
          id: canonicalId,
          name: dmName,
          description: t('Percakapan langsung dengan {{name}}', { name: dmName }),
          category: 'DIRECT MESSAGES',
          colonyId: 'anticeil',
          isDirectMessage: true,
          dmUserId: otherUserId,
          type: 'text',
        };
        const updated = [newDm, ...prev];
        saveStoredDmChannels(
          updated.filter((c) => c.category === 'DIRECT MESSAGES'),
        );
        return updated;
      });

      setActiveChannelId(canonicalId);
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('channel', canonicalId);
        window.history.replaceState(null, '', url.pathname + url.search);
      } catch {}
    }
  }, [currentUser?.id, activeChannelId, members]);


  // 5. Load threads for all forum channels in the active hub so sidebar shows child threads
  useEffect(() => {
    const onMembersChanged = (e: Event) => {
      const colonyId = (e as CustomEvent<{ colonyId?: string }>).detail?.colonyId;
      if (colonyId && activeColonyId && colonyId !== activeColonyId) return;
      const target = activeColonyId && activeColonyId !== 'anticeil' ? activeColonyId : undefined;
      colonyApi
        .getMembers(undefined, target)
        .then((list) => setMembers(Array.isArray(list) ? list : []))
        .catch(() => {});
    };
    window.addEventListener('anticeil_colony_members_changed', onMembersChanged);
    return () => window.removeEventListener('anticeil_colony_members_changed', onMembersChanged);
  }, [activeColonyId, setMembers]);

  useEffect(() => {
    if (!colonyChannels.length) return;
    const forumChannels = colonyChannels.filter((c) => c.type === 'forum');
    if (!forumChannels.length) return;

    forumChannels.forEach(async (fc) => {
      try {
        const ths = await colonyApi.getThreads(fc.id);
        if (ths) {
          setThreadsMap((prev) => ({ ...prev, [fc.id]: ths }));
        }
      } catch {}
    });
  }, [colonyChannels]);

  // 5. Auto-fetch and sync channels when switching to a colony
  useEffect(() => {
    if (!activeColonyId || activeColonyId === 'anticeil') {
      initialTargetChannelRef.current = null;
      return;
    }
    let mounted = true;
    const loadColonyChannels = async () => {
      try {
        const [res, colonyMembers] = await Promise.all([
          colonyApi.getChannels(activeColonyId),
          colonyApi.getMembers(undefined, activeColonyId).catch(() => []),
        ]);
        if (mounted) {
          setMembers(Array.isArray(colonyMembers) ? colonyMembers : []);
        }
        if (mounted && Array.isArray(res)) {
          const validColonyChannels = res
            .map((c) => ({
              ...c,
              colonyId: c.colonyId || (c as any).hubId || activeColonyId,
            }))
            .filter((c) => (c.colonyId || 'anticeil') === activeColonyId);

          setChannels((prev) => {
            const others = prev.filter(
              (c) => (c.colonyId || 'anticeil') !== activeColonyId,
            );
            const seenIds = new Set(others.map((c) => c.id));
            const fresh = validColonyChannels.filter((c) => !seenIds.has(c.id));
            return [...others, ...fresh];
          });
          const pathParts = window.location.pathname.split('/').filter(Boolean);
          const pathChannel =
            pathParts[0] === 'channels' && pathParts[2] && pathParts[2] !== '@me'
              ? pathParts[2]
              : null;
          const targetChannelParam =
            activeChannelId ||
            initialTargetChannelRef.current ||
            new URLSearchParams(window.location.search).get('channel') ||
            pathChannel;
          const targetActivityParam = new URLSearchParams(
            window.location.search,
          ).get('activity');
          if (targetActivityParam) {
            const normalizedAct =
              targetActivityParam === 'youtube'
                ? 'watch-together'
                : targetActivityParam;
            setSelectedActivityAppId(normalizedAct);
            setIsActivityOpen(true);
          }
          let matchedTarget = targetChannelParam
            ? res.find((c) => c.id === targetChannelParam)
            : null;
          if (matchedTarget) {
            setActiveChannelId(matchedTarget.id);
            if (matchedTarget.type === 'voice') {
              setActiveCallChannelId(matchedTarget.id);
              setIsCallPiP(false);
            }
            initialTargetChannelRef.current = null;
          } else {
            setActiveChannelId((curr) => {
              const exists = res.find((c) => c.id === curr);
              if (exists) {
                if (exists.type === 'voice') {
                  setActiveCallChannelId(exists.id);
                  setIsCallPiP(false);
                }
                return curr;
              }
              const defaultText = res.find(
                (c) => (c.type === 'text' || !c.type) && !c.isDirectMessage,
              );
              return defaultText?.id || res[0]?.id || '';
            });
          }
        }
      } catch (err) {
        console.warn('Failed to load channels for colony', activeColonyId, err);
      }
    };
    loadColonyChannels();
    return () => {
      mounted = false;
    };
  }, [activeColonyId]);
}
