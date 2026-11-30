import React, { useState, useEffect, useMemo } from 'react';
import {
  UserRound,
  Calendar,
  ShieldCheck,
  Mail,
  Copy,
  Check,
  Server,
  X,
  Phone,
  Video,
  Sparkles,
  UserPlus,
  UserMinus,
  ShieldBan,
  Trash2,
  MoreHorizontal,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { CommunityAvatar } from '@/chat/chat-avatar';
import { ColonyAvatar } from '@/features/colonies/components/colony-icon';
import { DisplayNameText } from './display-name-text';
import { profileApi, type UserProfileData } from '../api/profile-api';
import { friendsApi } from '@/features/friends/api/friends-api';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import type { ColonyMember, Colony } from '@/chat/chat-types';
import dayjs from 'dayjs';

function SidebarSectionCard({
  title,
  right,
  children,
}: {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-card/40 border border-border/50 rounded-xl p-3 shadow-2xs space-y-2">
      <div className="flex items-center justify-between text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
        <span>{title}</span>
        {right}
      </div>
      {children}
    </div>
  );
}

export interface DmUserProfileSidebarProps {
  userId: string;
  member?: ColonyMember;
  currentUser?: any;
  colonies?: Colony[];
  friends?: any;
  onStartCall?: (type: 'voice' | 'video') => void;
  onSelectColony?: (colonyId: string) => void;
  onClose?: () => void;
  t: (key: string) => string;
}

export function DmUserProfileSidebar({
  userId,
  member,
  currentUser,
  colonies = [],
  friends,
  onStartCall,
  onSelectColony,
  onClose,
  t,
}: DmUserProfileSidebarProps) {
  const [dbUser, setDbUser] = useState<any | null>(null);
  const [profileData, setProfileData] = useState<UserProfileData | null>(null);
  const [mutualHubs, setMutualHubs] = useState<Colony[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCopiedUsername, setIsCopiedUsername] = useState(false);
  const [isCopiedId, setIsCopiedId] = useState(false);
  const [localRemoved, setLocalRemoved] = useState(false);
  const [localBlocked, setLocalBlocked] = useState<boolean | null>(null);
  const [localPendingSent, setLocalPendingSent] = useState(false);

  // Private note persisted per user
  const [userNote, setUserNote] = useState('');

  useEffect(() => {
    if (!userId) return;
    let isMounted = true;
    setIsLoading(true);
    setLocalRemoved(false);
    setLocalBlocked(null);
    setLocalPendingSent(false);

    // Load persisted local note
    try {
      const saved = localStorage.getItem(`anticeil_user_note_${userId}`);
      setUserNote(saved || '');
    } catch {}

    // Real database query to /v1/users/:id, /v1/users/:id/profile, and mutual colonies
    Promise.all([
      api.get<any>(`/v1/users/${userId}`).catch(() => null),
      profileApi.getProfile(userId).catch(() => null),
      currentUser?.id && userId !== currentUser.id
        ? api
            .get<Colony[]>(
              `/v1/community/users/${encodeURIComponent(userId)}/mutual-colonies?userId=${encodeURIComponent(currentUser.id)}`,
            )
            .catch(() => [])
        : Promise.resolve([]),
    ])
      .then(([uData, pData, mutualData]) => {
        if (!isMounted) return;
        if (uData && (uData.id || uData.email)) setDbUser(uData);
        if (pData) setProfileData(pData);
        const list = Array.isArray(mutualData) ? mutualData : [];
        // Ensure current user is also in colonies list when colonies prop is populated
        const filtered =
          colonies.length > 0 ? list.filter((h) => colonies.some((c) => c.id === h.id)) : list;
        setMutualHubs(filtered);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [userId, currentUser?.id, colonies]);

  const handleSaveNote = (val: string) => {
    setUserNote(val);
    try {
      localStorage.setItem(`anticeil_user_note_${userId}`, val);
    } catch {}
  };

  // Resolved user properties
  const displayName = useMemo(() => {
    if (dbUser) {
      const full = `${dbUser.firstName || ''} ${dbUser.lastName || ''}`.trim();
      if (full) return full;
      if (dbUser.email) return dbUser.email.split('@')[0];
    }
    return member?.name || 'Pengguna Anticeil';
  }, [dbUser, member?.name]);

  const username = useMemo(() => {
    if (dbUser?.username) return dbUser.username;
    if (member?.username) return member.username;
    if (dbUser?.email) {
      return dbUser.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '');
    }
    return 'user';
  }, [dbUser, member?.username]);

  const email = dbUser?.email || member?.email || null;
  const avatarUrl = useMemo(() => {
    if (dbUser?.imageUrl || dbUser?.avatar) return dbUser.imageUrl || dbUser.avatar;
    if (member?.avatar || (member as any)?.imageUrl) return member?.avatar || (member as any)?.imageUrl;
    try {
      if (typeof window !== 'undefined') {
        const rawMsgs = localStorage.getItem('anticeil_colony_messages_v3');
        if (rawMsgs) {
          const msgsMap = JSON.parse(rawMsgs);
          for (const list of Object.values(msgsMap) as any[]) {
            if (!Array.isArray(list)) continue;
            for (let i = list.length - 1; i >= 0; i--) {
              const msg = list[i];
              if (msg?.senderAvatar) {
                if (userId && msg.senderId === userId) return msg.senderAvatar;
                if (displayName && msg.senderName && (
                  msg.senderName.toLowerCase() === displayName.toLowerCase() ||
                  msg.senderName.toLowerCase().startsWith(displayName.toLowerCase()) ||
                  displayName.toLowerCase().startsWith(msg.senderName.toLowerCase())
                )) {
                  return msg.senderAvatar;
                }
              }
            }
          }
        }
      }
    } catch {}
    return null;
  }, [dbUser, member, userId, displayName]);
  const status = member?.status || (dbUser?.status === 'ACTIVE' ? 'online' : 'online');
  const role = (dbUser?.platformRole || member?.role || 'member').toLowerCase();
  const createdAt = dbUser?.created || member?.joinedAt || null;

  const handleCopyUsername = () => {
    navigator.clipboard.writeText(`@${username}`);
    setIsCopiedUsername(true);
    setTimeout(() => setIsCopiedUsername(false), 2000);
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(userId);
    setIsCopiedId(true);
    setTimeout(() => setIsCopiedId(false), 2000);
  };

  const isSelfUser = Boolean(currentUser?.id && currentUser.id === userId);
  const friendsList = Array.isArray(friends) ? friends : friends?.allFriends || [];
  const blockedList = !Array.isArray(friends) ? friends?.blockedUsers || [] : [];
  const isBlocked =
    localBlocked !== null
      ? localBlocked
      : blockedList.some((b: any) => b.id === userId);
  const isFriend =
    !isBlocked &&
    !localRemoved &&
    friendsList.some((f: any) => f.id === userId);

  const handleToggleFriend = async () => {
    if (!userId || isSelfUser) return;
    if (isFriend) {
      setLocalRemoved(true);
      try {
        if (!Array.isArray(friends) && friends?.onDeleteFriend) {
          await friends.onDeleteFriend(userId);
        } else {
          await friendsApi.deleteFriend(userId, currentUser?.id);
          toast.success(t('Teman dihapus'));
        }
      } catch {
        setLocalRemoved(false);
        toast.error(t('Gagal menghapus teman'));
      }
    } else {
      setLocalPendingSent(true);
      try {
        if (!Array.isArray(friends) && friends?.onAddFriend) {
          await friends.onAddFriend(username || displayName, userId);
        } else {
          await friendsApi.sendFriendRequest(username || displayName, userId);
          toast.success(t('Permintaan pertemanan terkirim!'));
        }
      } catch {
        setLocalPendingSent(false);
        toast.error(t('Gagal mengirim permintaan pertemanan'));
      }
    }
  };

  const handleToggleBlock = async () => {
    if (!userId || isSelfUser) return;
    if (isBlocked) {
      setLocalBlocked(false);
      try {
        if (!Array.isArray(friends) && friends?.onUnblockUser) {
          await friends.onUnblockUser(userId);
        } else {
          await friendsApi.unblockUser(userId, currentUser?.id);
          toast.success(t('Pengguna telah dibuka blokirnya'));
        }
      } catch {
        setLocalBlocked(true);
        toast.error(t('Gagal membuka blokir pengguna'));
      }
    } else {
      setLocalBlocked(true);
      setLocalRemoved(true);
      try {
        if (!Array.isArray(friends) && friends?.onBlockUser) {
          await friends.onBlockUser({ id: userId, name: displayName, username, avatar: avatarUrl });
        } else {
          await friendsApi.blockUser(userId, currentUser?.id);
          toast.success(t('Pengguna berhasil diblokir'));
        }
      } catch {
        setLocalBlocked(false);
        toast.error(t('Gagal memblokir pengguna'));
      }
    }
  };

  return (
    <div className="flex flex-col h-full bg-sidebar border-l border-sidebar-border select-none w-full overflow-hidden">
      {/* Top Header Bar */}
      <div className="h-12 border-b border-sidebar-border px-4 flex items-center justify-between font-semibold text-xs text-muted-foreground uppercase tracking-wider shrink-0 bg-sidebar z-10">
        <div className="flex items-center gap-1.5 truncate">
          <UserRound className="w-4 h-4 text-foreground/80 shrink-0" />
          <span className="truncate">{t('Profil Pengguna')}</span>
        </div>
        {onClose && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-muted-foreground hover:text-foreground cursor-pointer"
            onClick={onClose}
            title={t('Tutup')}
          >
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>

      {/* Scrollable Profile Body */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
        {/* Popup-Style Banner: Left Fullname & Username, Right Avatar */}
        <div
          className="min-h-[128px] w-full bg-cover bg-center relative shrink-0 overflow-hidden transition-colors flex flex-col justify-between p-4 pb-5"
          style={{
            backgroundColor: profileData?.bannerUrl ? undefined : (profileData?.bannerColor || 'var(--card)'),
            backgroundImage: profileData?.bannerUrl ? `url(${profileData.bannerUrl})` : undefined,
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-sidebar via-sidebar/70 via-40% to-black/15 pointer-events-none" />

          {/* Top-Left: Role Badge */}
          <div className="relative z-10 flex items-center justify-between">
            {role === 'owner' || role === 'admin' ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sidebar-primary/20 border border-sidebar-primary/40 text-sidebar-primary flex items-center gap-1 backdrop-blur-xs shadow-xs">
                <ShieldCheck className="w-3 h-3" />
                {role === 'owner' ? t('Pemilik') : t('Admin')}
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/45 border border-white/15 text-white/90 flex items-center gap-1 backdrop-blur-xs shadow-xs">
                <Sparkles className="w-3 h-3 text-sidebar-primary" />
                {t('Anggota')}
              </span>
            )}
          </div>

          {/* Bottom Row: Name + Username on Left, Avatar on Right */}
          <div className="relative z-10 flex items-end justify-between gap-3 pt-4">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <DisplayNameText
                  as="h2"
                  name={displayName}
                  userId={userId}
                  displayNameStyle={profileData?.displayNameStyle || (dbUser as any)?.displayNameStyle || (member as any)?.displayNameStyle}
                  className="text-base font-black text-white leading-snug tracking-tight break-words drop-shadow-xs"
                />
                {profileData?.pronouns && (
                  <span className="text-[11px] text-white/75 font-medium">
                    • {profileData.pronouns}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-xs text-white/75 font-mono">
                <span className="truncate">@{username}</span>
                <button
                  onClick={handleCopyUsername}
                  className="text-white/60 hover:text-white transition-colors cursor-pointer shrink-0"
                  title={t('Salin Username')}
                >
                  {isCopiedUsername ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              </div>
            </div>

            <div className="relative rounded-full ring-2 ring-sidebar/90 bg-sidebar shrink-0 shadow-xl">
              <CommunityAvatar
                name={displayName}
                imageUrl={profileData?.avatarUrl || avatarUrl}
                size={64}
                showStatus
                status={status === 'offline' ? 'offline' : 'online'}
              />
            </div>
          </div>
        </div>

        {/* Clean Action Row: Frequent Actions + Three-Dots Menu */}
        {(onStartCall || !isSelfUser) && (
          <div className="px-4 pt-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {onStartCall && (
                <>
                  <Tooltip delayDuration={150}>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onStartCall('voice')}
                        className="h-8 px-2.5 rounded-lg bg-sidebar-accent/70 hover:bg-sidebar-accent gap-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{t('Suara')}</span>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="text-xs font-semibold">
                      {t('Panggilan Suara')}
                    </TooltipContent>
                  </Tooltip>

                  <Tooltip delayDuration={150}>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onStartCall('video')}
                        className="h-8 px-2.5 rounded-lg bg-sidebar-accent/70 hover:bg-sidebar-accent gap-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5 text-cyan-400" />
                        <span>{t('Video')}</span>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="text-xs font-semibold">
                      {t('Panggilan Video')}
                    </TooltipContent>
                  </Tooltip>
                </>
              )}

              {!isSelfUser && (
                <Tooltip delayDuration={150}>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant={isFriend ? 'secondary' : 'default'}
                      size="icon"
                      disabled={!isFriend && localPendingSent}
                      onClick={handleToggleFriend}
                      className="h-8 w-8 rounded-lg cursor-pointer"
                    >
                      {isFriend ? (
                        <UserMinus className="w-3.5 h-3.5" />
                      ) : (
                        <UserPlus className="w-3.5 h-3.5" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-xs font-semibold">
                    {isFriend ? t('Remove Friend') : localPendingSent ? t('Menunggu') : t('Add Friend')}
                  </TooltipContent>
                </Tooltip>
              )}
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 rounded-lg bg-sidebar-accent/50 hover:bg-sidebar-accent cursor-pointer shrink-0"
                  title={t('Menu Aksi')}
                >
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={handleCopyId} className="gap-2 text-xs cursor-pointer">
                  {isCopiedId ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{isCopiedId ? t('ID Pengguna Tersalin!') : t('Salin ID Pengguna')}</span>
                </DropdownMenuItem>

                {!isSelfUser && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={handleToggleBlock}
                      className="gap-2 text-xs cursor-pointer"
                    >
                      <ShieldBan className="w-3.5 h-3.5" />
                      <span>{isBlocked ? t('Unblock') : t('Block')}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => window.dispatchEvent(new Event('anticeil_open_clear_dm_dialog'))}
                      className="gap-2 text-xs text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('Hapus Riwayat DM')}</span>
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        {/* Custom Status / Status Thought */}
        {(profileData?.statusThought || member?.customStatus || member?.activity) && (
          <div className="px-4 pt-2.5">
            <div className="bg-card/40 border border-border/50 rounded-xl px-3 py-2 text-xs text-foreground/85 flex items-center gap-2 shadow-2xs">
              <span className="text-sm shrink-0">💬</span>
              <span className="truncate italic">
                {profileData?.statusThought || member?.customStatus || member?.activity}
              </span>
            </div>
          </div>
        )}

        <div className="px-4 pt-3 pb-4 space-y-3">
          {/* Card: Tentang Saya (About Me) */}
          <SidebarSectionCard title={t('Tentang Saya')}>
            <p className="text-xs text-foreground/90 leading-relaxed whitespace-pre-wrap break-words">
              {profileData?.bio || member?.bio || t('Belum ada bio yang ditulis.')}
            </p>

            {email && (
              <div className="flex items-center gap-2 pt-1 text-xs text-muted-foreground">
                <Mail className="w-3.5 h-3.5 text-muted-foreground/70 shrink-0" />
                <span className="truncate">{email}</span>
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="w-3.5 h-3.5 text-sidebar-primary shrink-0" />
              <span className="capitalize">
                {role === 'owner'
                  ? t('Pemilik Platform')
                  : role === 'admin'
                  ? t('Administrator')
                  : t('Anggota Komunitas')}
              </span>
            </div>
          </SidebarSectionCard>

          {/* Card: Anggota Sejak (Member Since) */}
          <SidebarSectionCard title={t('Anggota Sejak')}>
            <div className="flex items-center gap-2 text-xs text-foreground/90">
              <Calendar className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <span>
                {profileData?.createdAt || createdAt
                  ? dayjs(profileData?.createdAt || createdAt).format('D MMMM YYYY')
                  : '-'}
              </span>
            </div>
          </SidebarSectionCard>

          {/* Card: Colony Bersama (Mutual Colonies) */}
          <SidebarSectionCard title={t('Colony Bersama')} right={<span>{mutualHubs.length}</span>}>
            {mutualHubs.length === 0 ? (
              <div className="py-2 text-center text-xs text-muted-foreground/60">
                {t('Belum ada colony bersama')}
              </div>
            ) : (
              <div className="space-y-1">
                {mutualHubs.map((hub) => (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => onSelectColony?.(hub.id)}
                    className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-left hover:bg-sidebar-accent transition-colors group cursor-pointer"
                  >
                    <ColonyAvatar hub={hub} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-foreground truncate">
                        {hub.name}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {hub.membersCount || 1} {t('anggota')}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </SidebarSectionCard>

          {/* Card: Catatan Pribadi (Private Note) */}
          <SidebarSectionCard title={t('Catatan Pribadi')}>
            <textarea
              value={userNote}
              onChange={(e) => handleSaveNote(e.target.value)}
              placeholder={t('Klik untuk menambahkan catatan pribadi...')}
              rows={2}
              className="w-full resize-none bg-background/50 border border-border/40 rounded-lg p-2 text-xs text-foreground placeholder:text-muted-foreground/50 focus:outline-hidden focus:border-sidebar-primary transition-colors"
            />
            <p className="text-[10px] text-muted-foreground/60">
              {t('Hanya Anda yang dapat melihat catatan ini.')}
            </p>
          </SidebarSectionCard>
        </div>
      </div>
    </div>
  );
}
