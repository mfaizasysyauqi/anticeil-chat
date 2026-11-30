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
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { CommunityAvatar } from '@/chat/chat-avatar';
import { DisplayNameText } from './display-name-text';
import { profileApi, type UserProfileData } from '../api/profile-api';
import { friendsApi } from '@/features/friends/api/friends-api';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import type { ColonyMember, Colony } from '@/chat/chat-types';
import dayjs from 'dayjs';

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

    // Real database query to /v1/users/:id and /v1/users/:id/profile
    Promise.all([
      api.get<any>(`/v1/users/${userId}`).catch(() => null),
      profileApi.getProfile(userId).catch(() => null),
    ])
      .then(([uData, pData]) => {
        if (!isMounted) return;
        if (uData && (uData.id || uData.email)) setDbUser(uData);
        if (pData) setProfileData(pData);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [userId]);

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

  // Mutual hubs
  const mutualHubs = useMemo(() => {
    return colonies.filter((h) => h.id !== 'anticeil');
  }, [colonies]);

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
        {/* Banner (Synced with Edit Profile Banner Color & Image) */}
        <div
          className="h-36 w-full bg-cover bg-center relative border-b border-sidebar-border shrink-0 flex flex-col justify-end overflow-hidden transition-colors"
          style={{
            backgroundColor: profileData?.bannerUrl ? undefined : (profileData?.bannerColor || '#5c4d44'),
            backgroundImage: profileData?.bannerUrl ? `url(${profileData.bannerUrl})` : undefined,
          }}
        >
          {/* Theme Gradient Overlay (TikTok style fade-to-bottom) */}
          <div className="absolute inset-0 bg-gradient-to-t from-sidebar via-sidebar/70 via-40% to-transparent pointer-events-none z-10" />

          {/* Top-Right: Role Badge */}
          <div className="absolute top-2.5 right-2.5 z-20">
            {role === 'owner' || role === 'admin' ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sidebar-primary/20 border border-sidebar-primary/40 text-sidebar-primary flex items-center gap-1 backdrop-blur-xs shadow-xs">
                <ShieldCheck className="w-3 h-3" />
                {role === 'owner' ? t('Pemilik') : t('Admin')}
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 border border-white/15 text-white/90 flex items-center gap-1 backdrop-blur-xs shadow-xs">
                <Sparkles className="w-3 h-3 text-sidebar-primary" />
                {t('Anggota')}
              </span>
            )}
          </div>

          {/* Content Over Banner: Name & Username on Left, Avatar on Right */}
          <div className="relative z-20 px-4 pb-3 flex items-end justify-between gap-3">
            {/* Left: Name and Username */}
            <div className="min-w-0 flex-1 drop-shadow-md">
              <DisplayNameText
                as="h2"
                name={displayName}
                userId={userId}
                displayNameStyle={profileData?.displayNameStyle || (dbUser as any)?.displayNameStyle || (member as any)?.displayNameStyle}
                className="text-lg font-black text-white leading-tight truncate tracking-tight drop-shadow-sm"
              />
              <div className="flex items-center gap-1.5 text-xs text-white/80 font-mono mt-0.5 truncate">
                <span>@{username}</span>
                <button
                  type="button"
                  onClick={handleCopyUsername}
                  className="text-white/70 hover:text-white transition-colors p-0.5 rounded cursor-pointer"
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

            {/* Right: Avatar on the right */}
            <div className="relative rounded-full ring-4 ring-sidebar bg-sidebar shrink-0 shadow-xl">
              <CommunityAvatar
                name={displayName}
                imageUrl={profileData?.avatarUrl || avatarUrl}
                size={68}
                showStatus
                status={status === 'offline' ? 'offline' : 'online'}
              />
            </div>
          </div>
        </div>

        {/* Action Buttons below Banner */}
        {(onStartCall || !isSelfUser) && (
          <div className="px-4 pt-3 space-y-2">
            {onStartCall && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onStartCall('voice')}
                  className="flex-1 h-8 rounded-lg bg-sidebar-accent/60 hover:bg-sidebar-accent text-foreground text-xs gap-1.5 cursor-pointer"
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t('Panggilan Suara')}</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onStartCall('video')}
                  className="flex-1 h-8 rounded-lg bg-sidebar-accent/60 hover:bg-sidebar-accent text-foreground text-xs gap-1.5 cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{t('Panggilan Video')}</span>
                </Button>
              </div>
            )}

            {!isSelfUser && (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant={isFriend ? 'secondary' : 'default'}
                  size="sm"
                  disabled={!isFriend && localPendingSent}
                  onClick={handleToggleFriend}
                  className="flex-1 h-8 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  {isFriend ? (
                    <>
                      <UserMinus className="w-3.5 h-3.5" />
                      <span>{t('Remove Friend')}</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{localPendingSent ? t('Menunggu') : t('Add Friend')}</span>
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant={isBlocked ? 'destructive' : 'outline'}
                  size="sm"
                  onClick={handleToggleBlock}
                  className="flex-1 h-8 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <ShieldBan className="w-3.5 h-3.5" />
                  <span>{isBlocked ? t('Unblock') : t('Block')}</span>
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Custom Status / Activity */}
        {(member?.customStatus || member?.activity) && (
          <div className="px-4 pt-2.5">
            <div className="bg-card/40 border border-border/50 rounded-xl px-3 py-2 text-xs text-foreground/85 flex items-center gap-2 shadow-2xs">
              <span className="text-sm">💬</span>
              <span className="truncate italic">
                {member.customStatus || member.activity}
              </span>
            </div>
          </div>
        )}

        <div className="px-4 pt-3 pb-4 space-y-3.5">
          {/* Card: Tentang Saya (About Me) */}
          <div className="bg-card/40 border border-border/50 rounded-xl p-3 shadow-2xs space-y-2">
            <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              {t('Tentang Saya')}
            </div>
            <p className="text-xs text-foreground/90 leading-relaxed">
              {member?.bio || t('Anggota komunitas Anticeil')}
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
          </div>

          {/* Card: Anggota Sejak (Member Since) */}
          <div className="bg-card/40 border border-border/50 rounded-xl p-3 shadow-2xs space-y-1.5">
            <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              {t('Anggota Sejak')}
            </div>
            <div className="flex items-center gap-2 text-xs text-foreground/90">
              <Calendar className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <span>
                {createdAt
                  ? dayjs(createdAt).format('D MMMM YYYY')
                  : dayjs().format('D MMMM YYYY')}
              </span>
            </div>
          </div>

          {/* Card: Server Bersama (Mutual Servers) */}
          <div className="bg-card/40 border border-border/50 rounded-xl p-3 shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              <span>{t('Colony Bersama')}</span>
              <span>{mutualHubs.length}</span>
            </div>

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
                    <div className="w-7 h-7 rounded-lg bg-sidebar-primary/20 text-sidebar-primary flex items-center justify-center font-bold text-xs shrink-0 group-hover:bg-sidebar-primary group-hover:text-sidebar-primary-foreground transition-colors">
                      {hub.initials || hub.name.slice(0, 2).toUpperCase()}
                    </div>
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
          </div>

          {/* Card: Catatan Pribadi (Private Note) */}
          <div className="bg-card/40 border border-border/50 rounded-xl p-3 shadow-2xs space-y-1.5">
            <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              {t('Catatan Pribadi')}
            </div>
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
          </div>

          {/* Card: Aksi Cepat */}
          <div className="pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyId}
              className="w-full text-xs text-muted-foreground hover:text-foreground justify-center gap-1.5 cursor-pointer"
            >
              {isCopiedId ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t('ID Pengguna Tersalin!')}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{t('Salin ID Pengguna')}</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
