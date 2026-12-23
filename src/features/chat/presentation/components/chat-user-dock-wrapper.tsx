import React from 'react';
import { useNavigate } from 'react-router-dom';
import { UserBottomDock } from '@/shared/ui/profile/user-bottom-dock';
import {
  restoreFloatingAntApp,
  useFloatingAntAppStore,
} from '@/features/ant-apps/presentation/stores/floating-antapp-store';
import type { Colony, ColonyChannel } from '@/core/types';

export interface UserBottomDockWrapperProps {
  currentUser: any;
  currentUserName: string;
  isMuted: boolean;
  setIsMuted: (val: boolean) => void;
  isDeafened: boolean;
  setIsDeafened: (val: boolean) => void;
  handleOpenUserSettings: (section?: string) => void;
  handleOpenEditProfile?: () => void;
  handleLogout: () => void;
  handleGoogleSignIn: () => void;
  onOpenLoginDialog?: () => void;
  channels: ColonyChannel[];
  activeCallChannelId: string | null;
  activeColony: Colony | null;
  setActiveChannelId: (id: string) => void;
  setIsCallPiP: (pip: boolean) => void;
  setActiveCallChannelId: (id: string | null) => void;
  setIsAntAppOpen: (open: boolean) => void;
  onDisconnectCall?: () => void;
  selectedAntAppId?: string | null;
  isAntAppOpen?: boolean;
  isCallPiP?: boolean;
  activeChannel?: ColonyChannel | null;
  colonies?: Colony[];
  setActiveColonyId?: (id: string) => void;
  setHomeView?: (view: any) => void;
}

export const UserBottomDockWrapper: React.FC<UserBottomDockWrapperProps> = ({
  currentUser,
  currentUserName,
  isMuted,
  setIsMuted,
  isDeafened,
  setIsDeafened,
  handleOpenUserSettings,
  handleOpenEditProfile,
  handleLogout,
  handleGoogleSignIn,
  onOpenLoginDialog,
  channels,
  activeCallChannelId,
  activeColony,
  setActiveChannelId,
  setIsCallPiP,
  setActiveCallChannelId,
  setIsAntAppOpen,
  onDisconnectCall,
  selectedAntAppId,
  isAntAppOpen,
  isCallPiP,
  activeChannel,
  colonies = [],
  setActiveColonyId,
  setHomeView,
}) => {
  const activeCallChannel =
    (activeCallChannelId ? channels.find((c) => c.id === activeCallChannelId) : null) ||
    activeChannel;
  const floatingApp = useFloatingAntAppStore((state) => state.app);
  const floatingMode = useFloatingAntAppStore((state) => state.mode);
  const navigate = useNavigate();
  const effectiveAntAppId = selectedAntAppId ?? floatingApp?.id ?? null;
  const isAntAppActive = Boolean(isAntAppOpen) || Boolean(floatingApp);

  const handleToggleFloating = () => {
    const state = useFloatingAntAppStore.getState();
    if (state.app) {
      state.setMode(state.mode === 'window' ? 'minimized' : 'window');
      return;
    }
    if (effectiveAntAppId) {
      state.requestFloat(effectiveAntAppId);
      window.setTimeout(() => {
        useFloatingAntAppStore.getState().consumeFloatRequest(effectiveAntAppId);
      }, 8000);
    }
  };

  return (
    <UserBottomDock
      currentUser={currentUser}
      currentUserName={currentUserName}
      isMuted={isMuted}
      setIsMuted={setIsMuted}
      isDeafened={isDeafened}
      setIsDeafened={setIsDeafened}
      onOpenSettings={handleOpenUserSettings}
      onOpenEditProfile={handleOpenEditProfile}
      onLogout={handleLogout}
      onGoogleSignIn={handleGoogleSignIn}
      onOpenLoginDialog={onOpenLoginDialog}
      activeCallChannelId={activeCallChannelId}
      activeCallChannelName={activeCallChannel?.name}
      activeColonyName={activeColony?.name}
      isAntAppChannel={
        Boolean(effectiveAntAppId) ||
        (!!activeCallChannelId && activeCallChannel?.type !== 'voice' && activeCallChannel?.type !== 'stage')
      }
      isStageChannel={activeCallChannel?.type === 'stage'}
      selectedAntAppId={effectiveAntAppId}
      isAntAppOpen={isAntAppActive}
      isCallPiP={isCallPiP}
      isFloatingAntApp={Boolean(floatingApp)}
      isFloatingMinimized={floatingMode === 'minimized'}
      onToggleFloating={handleToggleFloating}
      colonies={colonies}
      onReturnToCall={() => {
        if (floatingApp) {
          const href = restoreFloatingAntApp();
          if (href) navigate(href);
          return;
        }
        const destId = activeCallChannelId || activeChannel?.id;
        if (destId) {
          const matchingChannel = channels.find((c) => c.id === destId);
          const targetColonyId = destId.startsWith('dm-') ? 'anticeil' : matchingChannel?.colonyId;
          if (targetColonyId && setActiveColonyId) {
            setActiveColonyId(targetColonyId);
          }
          setHomeView?.(null);
          setActiveChannelId(destId);
        } else if (selectedAntAppId) {
          setActiveColonyId?.('anticeil');
          setActiveChannelId('');
          setHomeView?.('apps');
        }
        setIsCallPiP(false);
        setIsAntAppOpen(true);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('anticeil_close_mobile_channels'));
        }
      }}
      onDisconnectCall={() => {
        if (floatingApp) {
          useFloatingAntAppStore.getState().close();
          return;
        }
        if (onDisconnectCall) {
          onDisconnectCall();
        } else {
          setActiveCallChannelId(null);
          setIsAntAppOpen(false);
          setIsCallPiP(false);
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.delete('activity');
            window.history.replaceState(null, '', url.toString());
            window.dispatchEvent(new CustomEvent('anticeil_activity_close'));
          }
        }
      }}
    />
  );
};
