import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { Radio } from 'lucide-react';
import { CountBadge } from '@/shared/ui/badge';
import { cn } from '@/shared/utils/index';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { GroupDmAvatar } from '@/shared/ui/colony-icon';;
import { DisplayNameText } from '@/shared/ui/display-name-text';
import type { ColonyChannel, ColonyMember } from '@/core/types';
import { formatSidebarBadge } from '@/shared/ui/channels/home/home-sidebar-badge.ts';
import { resolveDmUnreadCount } from '@/shared/utils/rail-utils';
import { HomeDmActionsMenu } from '@/shared/ui/channels/home/home-dm-actions-menu.tsx';

interface HomeDmListProps {
  currentUser?: any;
  activeChannelId: string;
  setActiveChannelId: (id: string) => void;
  setFriendsTab: (tab: any) => void;
  dmChannels: ColonyChannel[];
  members: ColonyMember[];
  unreadCounts?: Record<string, number | string>;
  activeCallCounts: Record<string, number>;
  pinnedFriendIds: string[];
  setPinnedFriendIds: Dispatch<SetStateAction<string[]>>;
  onItemClick?: () => void;
  onCloseDM?: (id: string) => void;
  onLeaveGroupDM?: (id: string) => void;
  setClearTargetDm: Dispatch<SetStateAction<{ id: string; peerId?: string | null; name: string } | null>>;
  storyRingUserIds?: string[];
  t: (key: string, params?: Record<string, any>) => string;
}

function StoryRingWrap({ active, children }: { active: boolean; children: ReactNode }) {
  if (!active) return <>{children}</>;
  return (
    <span className="shrink-0 rounded-full bg-gradient-to-tr from-primary via-accent-pink to-accent-cyan p-[1.5px]">
      <span className="block rounded-full bg-sidebar p-[1.5px]">{children}</span>
    </span>
  );
}

function isSelf(user: any, currentUser: any): boolean {
  if (!user || !currentUser) return false;
  const myId = currentUser.id ? String(currentUser.id) : '';
  const myEmail = (currentUser.email || '').toLowerCase().trim();
  const myName = (
    currentUser.name ||
    `${currentUser.firstName || ''} ${currentUser.lastName || ''}`
  )
    .toLowerCase()
    .trim();
  const myUsername = (currentUser.username || '').toLowerCase().trim();

  const uid = user.id ? String(user.id) : '';
  const uemail = (user.email || '').toLowerCase().trim();
  const uname = (user.name || user.displayName || user.firstName || '')
    .toLowerCase()
    .trim();
  const uusername = (user.username || '').toLowerCase().trim();

  if (myId && uid && myId === uid) return true;
  if (myEmail && uemail && myEmail === uemail) return true;
  if (myUsername && uusername && myUsername === uusername) return true;
  if (myName && uname && myName === uname) return true;
  return false;
}

export function HomeDmList({
  currentUser,
  activeChannelId,
  setActiveChannelId,
  setFriendsTab,
  dmChannels,
  members,
  unreadCounts,
  activeCallCounts,
  pinnedFriendIds,
  setPinnedFriendIds,
  onItemClick,
  onCloseDM,
  onLeaveGroupDM,
  setClearTargetDm,
  storyRingUserIds = [],
  t,
}: HomeDmListProps) {
  if (!currentUser) {
    return (
      <div className="px-2.5 py-3 text-2xs text-muted-foreground/60 leading-relaxed text-center">
        <p>{t('Belum ada pesan langsung.')}</p>
        <button
          onClick={() => {
            setActiveChannelId('');
            setFriendsTab('all');
          }}
          className="mt-1.5 text-primary hover:underline font-semibold cursor-pointer block mx-auto text-2xs"
        >
          {t('Buka Halaman Teman →')}
        </button>
      </div>
    );
  }

  const seen = new Set<string>();
  const validDms = dmChannels.filter((dm) => {
    const name = (dm.name || '').toLowerCase().trim();
    const id = String(dm.id || '');
    const dmUserId = String(dm.dmUserId || '');

    if (dm.isGroupDm || id.startsWith('gdm-')) {
      return true;
    }

    if (
      !id.startsWith('dm-') ||
      id === 'dm-u1' ||
      dmUserId === 'u1' ||
      (!dmUserId && (name === 'direct message' || name === 'pengguna')) ||
      dm.type === 'voice' ||
      dm.type === 'forum' ||
      dm.type === 'kanban' ||
      name.includes('general voice') ||
      name === 'pengguna anticeil'
    ) {
      return false;
    }

    if (name === 'pengguna' || name === 'direct message') {
      const hasMatchingMember = members.some((m) => {
        if (m.id === currentUser?.id) return false;
        return (dmUserId && m.id === dmUserId) || (m.id && id.includes(m.id));
      });
      if (!hasMatchingMember) return false;
    }
    const nameKey = `name-${name}`;
    const userKey = dmUserId ? `user-${dmUserId}` : null;
    if (seen.has(nameKey) || (userKey && seen.has(userKey))) return false;
    seen.add(nameKey);
    if (userKey) seen.add(userKey);
    return true;
  });

  if (validDms.length === 0) {
    return (
      <div className="px-2.5 py-3 text-2xs text-muted-foreground/60 leading-relaxed text-center">
        <p>{t('Belum ada pesan langsung.')}</p>
        <button
          onClick={() => {
            setActiveChannelId('');
            setFriendsTab('all');
          }}
          className="mt-1.5 text-primary hover:underline font-semibold cursor-pointer block mx-auto text-2xs"
        >
          {t('Buka Halaman Teman →')}
        </button>
      </div>
    );
  }

  const getPinKey = (d: ColonyChannel) =>
    d.isGroupDm || d.id.startsWith('gdm-') ? d.id : d.dmUserId;
  const sortedValidDms =
    pinnedFriendIds.length === 0
      ? validDms
      : [...validDms].sort((a, b) => {
          const ka = getPinKey(a);
          const kb = getPinKey(b);
          const pa = ka ? pinnedFriendIds.indexOf(ka) : -1;
          const pb = kb ? pinnedFriendIds.indexOf(kb) : -1;
          if (pa !== -1 && pb !== -1) return pa - pb;
          if (pa !== -1) return -1;
          if (pb !== -1) return 1;
          return 0;
        });

  return (
    <div className="space-y-0.5">
      {sortedValidDms.map((dm) => {
        const isActiveDm = activeChannelId === dm.id;
        const isGroup = Boolean(dm.isGroupDm || dm.id.startsWith('gdm-'));

        let otherUserId: string | null = null;
        if (dm.dmUserId && !isSelf({ id: dm.dmUserId }, currentUser)) {
          otherUserId = String(dm.dmUserId);
        }
        if (!otherUserId && dm.id?.startsWith('dm-')) {
          const parts = dm.id.slice(3).split('-').filter(Boolean);
          const peerPart = parts.find((p: string) => !isSelf({ id: p }, currentUser) && p !== 'chat');
          if (peerPart) otherUserId = peerPart;
        }

        const isGenericDmName =
          !dm.name ||
          dm.name.toLowerCase() === 'direct message' ||
          dm.name.toLowerCase() === 'pesan langsung' ||
          isSelf({ name: dm.name }, currentUser);

        const member = isGroup
          ? null
          : members.find((m) => {
              if (isSelf(m, currentUser)) return false;
              if (otherUserId && String(m.id) === otherUserId) return true;
              if (!isGenericDmName && dm.name) {
                const mName = (m.name || '').toLowerCase();
                const mUser = (m.username || '').toLowerCase();
                const dName = dm.name.toLowerCase();
                return mName === dName || mUser === dName;
              }
              return false;
            });

        let cachedMessageAvatar: string | undefined;
        try {
          if (typeof window !== 'undefined') {
            const rawMsgs = localStorage.getItem('anticeil_colony_messages_v3');
            if (rawMsgs) {
              const msgsMap = JSON.parse(rawMsgs);
              const channelMsgs = msgsMap[dm.id];
              if (Array.isArray(channelMsgs)) {
                for (let i = channelMsgs.length - 1; i >= 0; i--) {
                  const msg = channelMsgs[i];
                  if (
                    msg?.senderAvatar &&
                    !isSelf({ id: msg.senderId, name: msg.senderName, username: msg.senderUsername }, currentUser)
                  ) {
                    cachedMessageAvatar = msg.senderAvatar;
                    break;
                  }
                }
              }
              if (!cachedMessageAvatar && !isGenericDmName && dm.name) {
                const searchName = dm.name.toLowerCase().trim();
                for (const list of Object.values(msgsMap) as any[]) {
                  if (!Array.isArray(list)) continue;
                  for (let i = list.length - 1; i >= 0; i--) {
                    const msg = list[i];
                    if (
                      msg?.senderAvatar &&
                      msg.senderName &&
                      !isSelf({ id: msg.senderId, name: msg.senderName, username: msg.senderUsername }, currentUser) &&
                      (msg.senderName.toLowerCase() === searchName ||
                        msg.senderName.toLowerCase().startsWith(searchName) ||
                        searchName.startsWith(msg.senderName.toLowerCase()))
                    ) {
                      cachedMessageAvatar = msg.senderAvatar;
                      break;
                    }
                  }
                  if (cachedMessageAvatar) break;
                }
              }
            }
          }
        } catch {}

        const myAvatar = currentUser?.imageUrl || currentUser?.avatar || null;
        const candidateAvatars = [
          member?.avatar,
          (member as any)?.imageUrl,
          (dm as any).recipientAvatar,
          (dm as any).avatar,
          (dm as any).imageUrl,
          (dm as any).dmUserAvatar,
          (dm as any).icon,
          cachedMessageAvatar,
        ].filter(Boolean);

        const resolvedImageUrl =
          candidateAvatars.find((av) => !myAvatar || av !== myAvatar) || undefined;

        return (
          <div
            key={dm.id}
            onClick={() => {
              setActiveChannelId(dm.id);
              onItemClick?.();
            }}
            className={cn(
              'w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all text-left group cursor-pointer',
              isActiveDm
                ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
                : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
            )}
          >
            {isGroup ? (
              <GroupDmAvatar
                name={dm.name}
                imageUrl={(dm as any).avatar || (dm as any).iconUrl || (dm as any).imageUrl}
                size={20}
                isActive={isActiveDm}
              />
            ) : (
              <StoryRingWrap
                active={Boolean(
                  otherUserId && storyRingUserIds.includes(String(otherUserId)),
                )}
              >
                <CommunityAvatar
                  name={member?.name || member?.username || dm.name || 'Pengguna'}
                  imageUrl={resolvedImageUrl}
                  size={20}
                  status={member?.status || (dm as any).status || (!isSelf(dm, currentUser) ? 'online' : undefined)}
                  showStatus={Boolean(member?.status || (dm as any).status || !isSelf(dm, currentUser))}
                />
              </StoryRingWrap>
            )}
            {isGroup ? (
              <span className="truncate flex-1">{dm.name}</span>
            ) : (
              <DisplayNameText
                name={member?.name || member?.username || dm.name}
                userId={member?.id || otherUserId || dm.dmUserId}
                displayNameStyle={(member as any)?.displayNameStyle || (dm as any).displayNameStyle}
                className="truncate flex-1"
              />
            )}
            {activeCallCounts[dm.id] && activeCallCounts[dm.id] > 0 ? (
              <span className="px-1.5 py-0.5 rounded text-xss font-bold bg-success/20 text-success-text flex items-center gap-1 shrink-0 animate-pulse">
                <Radio className="size-2.5" />
                {activeCallCounts[dm.id]}
              </span>
            ) : null}
            {(() => {
              const unreadKeys = isGroup
                ? [dm.id]
                : [
                    dm.id,
                    otherUserId ? `dm-${otherUserId}` : null,
                    member?.id ? `dm-${member.id}` : null,
                    dm.dmUserId ? `dm-${dm.dmUserId}` : null,
                    otherUserId,
                    member?.id,
                  ];
              const dmUnread = formatSidebarBadge(
                resolveDmUnreadCount(unreadCounts, unreadKeys, (dm as any).unreadCount),
              );
              return <CountBadge count={dmUnread} />;
            })()}
            <HomeDmActionsMenu
              dm={dm}
              isGroup={isGroup}
              member={member}
              otherUserId={otherUserId}
              pinnedFriendIds={pinnedFriendIds}
              setPinnedFriendIds={setPinnedFriendIds}
              currentUser={currentUser}
              onCloseDM={onCloseDM}
              onLeaveGroupDM={onLeaveGroupDM}
              setClearTargetDm={setClearTargetDm}
              t={t}
            />
          </div>
        );
      })}
    </div>
  );
}
