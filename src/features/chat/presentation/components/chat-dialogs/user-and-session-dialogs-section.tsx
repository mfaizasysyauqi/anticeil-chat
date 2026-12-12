import type { Colony, ColonyChannel } from '@/core/types';
import { InvitePreviewDialog } from '@/shared/ui/colonies/invite-preview-dialog';
import { type useColonyModals } from '@/shared/hooks/colonies/use-colony-modals';
import { ColonyInviteDialog } from '@/shared/ui/colonies/colony-invite-dialog';;;;
import { CreateThreadModal } from '@/shared/ui/threads/create-thread-modal';
import { ThreadDrawer } from '@/shared/ui/threads/thread-drawer';;
import { UserSettingsModal } from '@/shared/ui/user-settings/user-settings-modal';
import { EditProfileDialog } from '@/shared/ui/profile/edit-profile-dialog';

type Translator = (key: string, params?: Record<string, any>) => string;

export function UserAndSessionDialogsSection({
  colonyModals,
  activeColony,
  members,
  t,
  isUserSettingsOpen,
  setIsUserSettingsOpen,
  colonies,
  currentUser,
  currentUserName,
  updateNameMutation,
  updateUsernameMutation,
  theme,
  setTheme,
  handleGoogleSignIn,
  handleLogout,
  userSettingsInitialSection,
  isEditProfileOpen,
  setIsEditProfileOpen,
  handleOpenUserSettings,
  isCreateThreadModalOpen,
  setIsCreateThreadModalOpen,
  activeChannel,
  handleCreateThread,
  isThreadDrawerOpen,
  setIsThreadDrawerOpen,
  activeThread,
  threadMessages,
  handleSendThreadMessage,
  renderFormattedMessage,
}: {
  colonyModals: ReturnType<typeof useColonyModals>;
  activeColony: Colony | null;
  members: any[];
  t: Translator;
  isUserSettingsOpen: boolean;
  setIsUserSettingsOpen: (open: boolean) => void;
  colonies: Colony[];
  currentUser: any;
  currentUserName: string;
  updateNameMutation: any;
  updateUsernameMutation: any;
  theme: any;
  setTheme: any;
  handleGoogleSignIn: () => void;
  handleLogout: () => void;
  userSettingsInitialSection?: string;
  isEditProfileOpen: boolean;
  setIsEditProfileOpen: (open: boolean) => void;
  handleOpenUserSettings?: (section?: string) => void;
  isCreateThreadModalOpen: boolean;
  setIsCreateThreadModalOpen: (open: boolean) => void;
  activeChannel: ColonyChannel | null;
  handleCreateThread: (name: string, initialMessage?: string) => Promise<void>;
  isThreadDrawerOpen: boolean;
  setIsThreadDrawerOpen: (open: boolean) => void;
  activeThread: any;
  threadMessages: any[];
  handleSendThreadMessage: (content: string) => Promise<void>;
  renderFormattedMessage: (text: string) => React.ReactNode;
}) {
  return (
    <>
      <ColonyInviteDialog
        open={colonyModals.isInviteOpen}
        onOpenChange={colonyModals.setIsInviteOpen}
        activeServer={activeColony}
        onInviteUsername={colonyModals.handleInviteByUsername}
        members={members}
        t={t}
      />

      <InvitePreviewDialog
        inviteCode={colonyModals.pendingInvitePreviewCode}
        onClose={() => colonyModals.setPendingInvitePreviewCode(null)}
        currentUser={currentUser}
        isJoining={colonyModals.isJoiningColony}
        onAcceptInvite={(code, proof) => colonyModals.handleJoinColony(code, proof)}
        t={t}
      />

      <UserSettingsModal
        open={isUserSettingsOpen}
        onOpenChange={setIsUserSettingsOpen}
        colonies={colonies}
        currentUser={currentUser}
        currentUserName={currentUserName}
        onSaveDisplayName={async (name) => {
          await updateNameMutation.mutateAsync({ firstName: name, lastName: '' });
        }}
        isSavingDisplayName={updateNameMutation.isPending}
        onSaveUsername={async (username) => {
          await updateUsernameMutation.mutateAsync({ username });
        }}
        isSavingUsername={updateUsernameMutation.isPending}
        theme={theme}
        setTheme={setTheme}
        onGoogleSignIn={handleGoogleSignIn}
        onLogout={handleLogout}
        initialSection={userSettingsInitialSection}
        onOpenEditProfile={() => {
          setIsEditProfileOpen(true);
        }}
      />

      <EditProfileDialog
        open={isEditProfileOpen}
        onOpenChange={setIsEditProfileOpen}
        currentUser={currentUser}
        currentUserName={currentUserName}
        colonies={colonies}
        onOpenUserSettings={(section?: string) => {
          setIsEditProfileOpen(false);
          if (handleOpenUserSettings) {
            handleOpenUserSettings(section);
          } else {
            setIsUserSettingsOpen(true);
            if (section && typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('anticeil_open_user_settings', { detail: { section } }),
              );
            }
          }
        }}
      />

      <CreateThreadModal
        isOpen={isCreateThreadModalOpen}
        onClose={() => setIsCreateThreadModalOpen(false)}
        channelName={activeChannel?.name}
        onCreateThread={handleCreateThread}
      />

      <ThreadDrawer
        isOpen={isThreadDrawerOpen}
        onClose={() => setIsThreadDrawerOpen(false)}
        activeThread={activeThread}
        threadMessages={threadMessages}
        onSendMessage={handleSendThreadMessage}
        renderFormattedMessage={renderFormattedMessage}
      />
    </>
  );
}
