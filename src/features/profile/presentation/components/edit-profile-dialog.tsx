import { useCallback, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog';
import { cn } from '@/shared/utils/index';
import { LAYOUT_DIALOG_SPACING } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import { useTheme } from '@/core/theme/index';
import { resolveCssVarHex } from '@/shared/utils/color';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import type { UserProfileWidgets } from '@/features/profile/data/datasources/profile-api';
import { profileApi } from '@/features/profile/data/datasources/profile-api';
import { ConnectGithubDialog } from '@/features/profile/presentation/components/connect-github-dialog';
import { EditProfileChrome } from '@/features/profile/presentation/components/edit-profile-chrome';
import { EditProfileDialogBody } from '@/features/profile/presentation/components/edit-profile-dialog-body';
import { EditProfileSaveBar } from '@/features/profile/presentation/components/edit-profile-save-bar';
import { EditProfileSubDialogsSection } from '@/features/profile/presentation/components/edit-profile-subdialogs-section';
import { useEditProfileLoader } from '@/features/profile/presentation/components/use-edit-profile-loader';
import { useEditProfileUi } from '@/features/profile/presentation/components/use-edit-profile-ui';
import { useEditProfileActions } from '@/features/profile/presentation/components/use-edit-profile-actions';

export interface EditProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUser: any;
  currentUserName: string;
  colonies?: Colony[];
  onNavigateSection?: (section: string) => void;
  onOpenUserSettings?: (section?: string) => void;
}

export function EditProfileDialog({
  open,
  onOpenChange,
  currentUser,
  currentUserName,
  colonies: initialColonies,
  onNavigateSection,
  onOpenUserSettings,
}: EditProfileDialogProps) {
  const { t } = useTranslation();
  const { theme: appTheme } = useTheme();
  const getThemeDefaultColors = useCallback(() => {
    const bg = resolveCssVarHex('--background', '#000000');
    return { primary: bg, accent: bg };
  }, [appTheme]);
  const defaultAvatar = currentUser?.imageUrl || currentUser?.avatar || null;
  const [profileWidgets, setProfileWidgets] = useState<UserProfileWidgets>({
    customNote: null,
    interests: null,
    socialLinks: null,
    featuredColony: null,
    activity: null,
    showActivity: true,
    showConnections: true,
    dismissedSuggested: false,
  });
  const [userColoniesList, setUserColoniesList] = useState<Colony[]>(initialColonies || []);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const ui = useEditProfileUi();
  const profile = useEditProfileLoader({
    open,
    currentUser,
    defaultAvatar,
    initialColonies,
    appTheme,
    getThemeDefaultColors,
    setProfileWidgets,
    setUserColoniesList,
  });
  const actions = useEditProfileActions({
    profile,
    ui,
    profileWidgets,
    setProfileWidgets,
    currentUser,
    defaultAvatar,
    onOpenChange,
    onOpenUserSettings,
    onNavigateSection,
  });

  const { activeViewMode, setActiveViewMode, isConnectModalOpen, setIsConnectModalOpen } = ui;
  const { isConnectingPlatform, handleConnectGitHubOAuth, handleDisconnectGitHubOAuth } = actions;
  const activeAvatar = profile.profileAvatarUrl || defaultAvatar;
  const activeName = currentUserName;

  const persistWidgets = async (updatedWidgets: UserProfileWidgets) => {
    setProfileWidgets(updatedWidgets);
    try {
      await profileApi.updateProfile({
        widgets: {
          ...updatedWidgets,
          nameplate: profile.profileNameplate,
          profileFrame: profile.profileFrame,
          profileEffect: profile.profileEffect,
          profileTheme: profile.profileTheme,
          avatarDecoration: profile.profileAvatarDecoration,
          displayNameStyle: profile.displayNameStyle,
        },
      });
    } catch {}
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="two-pane"
        showCloseButton={false}
        className={cn(LAYOUT_DIALOG_SPACING.TWO_PANE_CONTAINER, 'bg-card z-[70]')}
        overlayClassName="z-[70]"
      >
        <DialogTitle className="sr-only">{t('Edit Profiles')}</DialogTitle>

        <div className="flex-1 w-full h-full min-h-0 flex flex-col overflow-hidden relative">
          <EditProfileChrome
            activeViewMode={activeViewMode}
            setActiveViewMode={setActiveViewMode}
            onClose={() => onOpenChange(false)}
          />

          <EditProfileDialogBody
            profile={profile}
            ui={ui}
            actions={actions}
            profileWidgets={profileWidgets}
            persistWidgets={persistWidgets}
            userColoniesList={userColoniesList}
            avatarInputRef={avatarInputRef}
            bannerInputRef={bannerInputRef}
            currentUser={currentUser}
            currentUserName={currentUserName}
            defaultAvatar={defaultAvatar}
          />

          <EditProfileSaveBar profile={profile} actions={actions} onOpenChange={onOpenChange} />
        </div>

        <ConnectGithubDialog
          open={isConnectModalOpen}
          onClose={() => setIsConnectModalOpen(false)}
          userConnections={profile.userConnections}
          isConnecting={isConnectingPlatform}
          onConnect={handleConnectGitHubOAuth}
          onDisconnect={handleDisconnectGitHubOAuth}
        />

        <EditProfileSubDialogsSection
          profile={profile}
          ui={ui}
          actions={actions}
          currentUser={currentUser}
          currentUserName={currentUserName}
          activeAvatar={activeAvatar}
          activeName={activeName}
        />
      </DialogContent>
    </Dialog>
  );
}
