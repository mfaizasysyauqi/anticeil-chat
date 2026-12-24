import { appPathname } from '@/shared/utils/app-base';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import { channelsApi as channelApi } from '@/shared/api/channels/channels-api';
import { threadsApi as threadApi } from '@/shared/api/threads/threads-repository';;
import type { UseChatInitLoaderProps } from '@/features/chat/presentation/hooks/chat-init-loader-types';

export function useChatInitColonySync({
  activeColonyId,
  activeChannelId,
  colonyChannels,
  setMembers,
  setThreadsMap,
  setChannels,
  setActiveChannelId,
  setActiveCallChannelId,
  setIsCallPiP,
  setSelectedAntAppId,
  setIsAntAppOpen,
}: UseChatInitLoaderProps) {
  const { mutateAsync: getThreadsAsync } = useMutation({
    mutationFn: (channelId: string) => threadApi.getThreads(channelId),
  });
  const getThreads = (channelId: string) => getThreadsAsync(channelId);
  const initialTargetChannelRef = useRef<string | null>(null);
  if (initialTargetChannelRef.current === null && typeof window !== 'undefined') {
    const pathParts = appPathname().split('/').filter(Boolean);
    const pathChannel =
      pathParts[0] === 'channels'
        ? pathParts[1] === '@me'
          ? pathParts[2]
          : pathParts[2]
        : null;
    initialTargetChannelRef.current =
      new URLSearchParams(window.location.search).get('channel') || pathChannel || null;
  }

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
    window.addEventListener('anticeil_profile_updated', onMembersChanged);
    return () => {
      window.removeEventListener('anticeil_colony_members_changed', onMembersChanged);
      window.removeEventListener('anticeil_profile_updated', onMembersChanged);
    };
  }, [activeColonyId, setMembers]);

  useEffect(() => {
    if (!colonyChannels.length) return;
    const forumChannels = colonyChannels.filter((c) => c.type === 'forum');
    if (!forumChannels.length) return;

    forumChannels.forEach(async (fc) => {
      try {
        const ths = await getThreads(fc.id);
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
          channelApi.getChannels(activeColonyId),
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
          const pathParts = appPathname().split('/').filter(Boolean);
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
          if (targetActivityParam && !targetChannelParam) {
            const normalizedAct =
              targetActivityParam === 'youtube'
                ? 'watch-together'
                : targetActivityParam;
            setSelectedAntAppId(normalizedAct);
            setIsAntAppOpen(true);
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
