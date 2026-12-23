import { useState, useEffect } from 'react';
import { Settings, LogIn } from 'lucide-react';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { Button } from '@/shared/ui/button';
import { cn, formatUsername } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { UserProfileDialog, type UserPresenceStatus } from '@/shared/ui/profile/user-profile-dialog';
import { profileApi, type UserProfileData } from '@/shared/api/profile/profile-api';
import { resolveCosmeticMediaUrl } from '@/shared/contracts/profile/profile-constants';
import { UserBottomDockAntApp } from '@/shared/ui/profile/user-bottom-dock-antapp.tsx';
import { UserBottomDockControls } from '@/shared/ui/profile/user-bottom-dock-controls';

interface UserBottomDockProps {
  currentUser: any;
  currentUserName: string;
  isMuted: boolean;
  setIsMuted: (muted: boolean) => void;
  isDeafened: boolean;
  setIsDeafened: (deafened: boolean) => void;
  onOpenSettings?: (section?: string) => void;
  onOpenEditProfile?: () => void;
  onLogout?: () => void;
  onGoogleSignIn?: () => void;
  onOpenLoginDialog?: () => void;
  activeCallChannelId?: string | null;
  activeCallChannelName?: string;
  activeColonyName?: string;
  /** True when the active call is a text-channel activity, not a voice channel call */
  isAntAppChannel?: boolean;
  isStageChannel?: boolean;
  selectedAntAppId?: string | null;
  isAntAppOpen?: boolean;
  isCallPiP?: boolean;
  isFloatingAntApp?: boolean;
  isFloatingMinimized?: boolean;
  onToggleFloating?: () => void;
  onReturnToCall?: () => void;
  onDisconnectCall?: () => void;
  className?: string;
  colonies?: any[];
}

export function UserBottomDock({
  currentUser,
  currentUserName,
  isMuted,
  setIsMuted,
  isDeafened,
  setIsDeafened,
  onOpenSettings,
  onOpenEditProfile,
  onLogout: _onLogout,
  onGoogleSignIn,
  onOpenLoginDialog,
  activeCallChannelId,
  activeCallChannelName,
  activeColonyName,
  isAntAppChannel = false,
  isStageChannel = false,
  selectedAntAppId,
  isAntAppOpen,
  isCallPiP,
  isFloatingAntApp,
  isFloatingMinimized,
  onToggleFloating,
  onReturnToCall,
  onDisconnectCall,
  className,
  colonies = [],
}: UserBottomDockProps) {
  const { t } = useTranslation();

  const [isProfileDialogOpen, setIsProfileDialogOpen] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [presence, setPresence] = useState<UserPresenceStatus>(() => {
    try {
      return (localStorage.getItem('anticeil_user_presence') as UserPresenceStatus) || 'online';
    } catch {
      return 'online';
    }
  });

  useEffect(() => {
    if (!currentUser?.id) {
      setUserProfile(null);
      return;
    }
    let mounted = true;
    profileApi
      .getProfile(currentUser.id)
      .then((data) => {
        if (mounted && data) setUserProfile(data);
      })
      .catch(() => {});

    const handleProfileUpdated = (e: Event) => {
      const detail = (e as CustomEvent<UserProfileData>).detail;
      if (detail && mounted) {
        setUserProfile(detail);
      }
    };
    const handlePresenceChange = (e: Event) => {
      const detail = (e as CustomEvent<UserPresenceStatus>).detail;
      if (detail) setPresence(detail);
    };
    window.addEventListener('anticeil_profile_updated', handleProfileUpdated);
    window.addEventListener('anticeil_presence_change', handlePresenceChange);
    return () => {
      mounted = false;
      window.removeEventListener('anticeil_profile_updated', handleProfileUpdated);
      window.removeEventListener('anticeil_presence_change', handlePresenceChange);
    };
  }, [currentUser?.id]);

  return (
    <div
      className={cn(
        'sticky bottom-0 z-20 w-full flex flex-col shrink-0 select-none bg-sidebar border-t border-sidebar-border',
        className,
      )}
    >
      {/* 1. Discord-Style Active Activity Dock Card (Image 1) */}
      <UserBottomDockAntApp
        selectedAntAppId={selectedAntAppId}
        isAntAppOpen={isAntAppOpen}
        isCallPiP={isCallPiP}
        activeCallChannelId={activeCallChannelId}
        activeCallChannelName={activeCallChannelName}
        activeColonyName={activeColonyName}
        isAntAppChannel={isAntAppChannel}
        isStageChannel={isStageChannel}
        isFloating={isFloatingAntApp}
        isFloatingMinimized={isFloatingMinimized}
        onToggleFloating={onToggleFloating}
        onReturnToCall={onReturnToCall}
        onDisconnectCall={onDisconnectCall}
        t={t}
      />

      {/* User Dock Bar */}
      {!currentUser ? (
        <div className="w-full h-14 px-2 py-2 flex items-center justify-between gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              if (onOpenLoginDialog) {
                onOpenLoginDialog();
              } else if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('anticeil_open_auth_dialog'));
              } else if (onGoogleSignIn) {
                onGoogleSignIn();
              } else {
                onOpenSettings?.('account');
              }
            }}
            className="flex-1 flex items-center justify-center gap-2 h-9 text-xs font-semibold bg-primary text-primary-foreground hover:opacity-90 cursor-pointer shadow-xs rounded-lg"
          >
            <LogIn className="size-3.5 shrink-0" />
            <span>{t('Login')}</span>
          </Button>
          <button
            type="button"
            onClick={() => {
              if (onOpenLoginDialog) {
                onOpenLoginDialog();
              } else if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('anticeil_open_auth_dialog'));
              } else if (onGoogleSignIn) {
                onGoogleSignIn();
              } else {
                onOpenSettings?.('account');
              }
            }}
            className="size-8 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/60 rounded-lg cursor-pointer transition-colors shrink-0"
            title={t('Pengaturan Pengguna')}
          >
            <Settings className="size-4" />
          </button>
        </div>
      ) : (
        <div className="w-full h-14 px-2 py-2 flex items-center justify-between">
          <div
            onClick={() => setIsProfileDialogOpen((prev) => !prev)}
            className="flex items-center gap-2 min-w-0 flex-1 mr-1 p-1 rounded-md hover:bg-sidebar-accent/60 cursor-pointer transition-colors group/user"
            title={t('Lihat profil pengguna')}
          >
            <CommunityAvatar
              name={currentUserName}
              imageUrl={userProfile?.avatarUrl || currentUser?.imageUrl || currentUser?.avatar}
              avatarDecoration={userProfile?.avatarDecoration || userProfile?.widgets?.avatarDecoration}
              avatarDecorationUrl={resolveCosmeticMediaUrl(
                'avatarDecoration',
                userProfile?.avatarDecoration || userProfile?.widgets?.avatarDecoration,
                userProfile?.widgets?.customCosmeticUrls,
              )}
              profileFrame={userProfile?.profileFrame || userProfile?.widgets?.profileFrame}
              size={32}
              status={presence}
              showStatus
              className="shrink-0"
            />
            <div className="flex flex-col min-w-0 flex-1">
              <DisplayNameText
                name={currentUserName}
                userId={currentUser?.id}
                displayNameStyle={currentUser?.displayNameStyle}
                className="text-xs font-semibold truncate leading-tight text-foreground group-hover/user:text-primary transition-colors"
              />
              <span className="text-xss text-muted-foreground font-mono leading-tight mt-0.5 truncate">
                {currentUser?.username
                  ? formatUsername(currentUser.username)
                  : currentUser?.email
                  ? formatUsername(currentUser.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, ''))
                  : '@atur_username'}
              </span>
            </div>
          </div>

          <UserBottomDockControls
            isMuted={isMuted}
            setIsMuted={setIsMuted}
            isDeafened={isDeafened}
            setIsDeafened={setIsDeafened}
            onOpenSettings={onOpenSettings}
            t={t}
          />
        </div>
      )}

      {/* Discord-style User Profile Dialog */}
      {currentUser && (
        <UserProfileDialog
          isOpen={isProfileDialogOpen}
          onClose={() => setIsProfileDialogOpen(false)}
          currentUser={currentUser}
          currentUserName={currentUserName}
          onOpenEditProfile={onOpenEditProfile}
          onOpenSettings={onOpenSettings}
          colonies={colonies?.filter(
            (c) =>
              c.id !== 'anticeil' &&
              c.id !== '@me' &&
              c.name?.toLowerCase().trim() !== 'pesan langsung' &&
              c.name?.toLowerCase().trim() !== 'direct messages'
          ) || []}
        />
      )}
    </div>
  );
}
