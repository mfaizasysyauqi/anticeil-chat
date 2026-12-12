import type { Colony, ColonyChannel, ColonyMember } from '@/core/types';
import { SendGiftDialog } from '@/shared/ui/gifts/send-gift-dialog';
import { useMediaModals } from '@/shared/hooks/media/use-media-modals';
import { QuickAddEmojiDialog } from '@/shared/ui/media/quick-add-emoji-dialog';
import { QuickAddStickerDialog } from '@/shared/ui/media/quick-add-sticker-dialog';;;
import { DeleteColonyDialog } from '@/shared/ui/colonies/delete-colony-dialog';
import { LeaveColonyDialog } from '@/shared/ui/colonies/leave-colony-dialog';
import { EditColonyDialog } from '@/shared/ui/colonies/edit-colony-dialog';
import { CreateOrJoinColonyDialog } from '@/shared/ui/colonies/create-or-join-colony-dialog';
import { type useColonyModals } from '@/shared/hooks/colonies/use-colony-modals';;;;;;;
import { ColonySettingsDialog } from '@/features/colony-settings/index';

type Translator = (key: string, params?: Record<string, any>) => string;

export function MediaAndColonyDialogsSection({
  mediaModals,
  activeColony,
  isGiftModalOpen,
  setIsGiftModalOpen,
  handleSendGift,
  colonyModals,
  currentUser,
  members,
  channels,
  onUpdateColony,
  setMembers,
  onOpenWebhooks,
  onNavigateToApps,
  t,
}: {
  mediaModals: ReturnType<typeof useMediaModals>;
  activeColony: Colony | null;
  isGiftModalOpen: boolean;
  setIsGiftModalOpen: (open: boolean) => void;
  handleSendGift: (gift: any) => void;
  colonyModals: ReturnType<typeof useColonyModals>;
  currentUser: any;
  members: ColonyMember[];
  channels: ColonyChannel[];
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  setMembers: React.Dispatch<React.SetStateAction<ColonyMember[]>>;
  onOpenWebhooks: () => void;
  onNavigateToApps?: () => void;
  t: Translator;
}) {
  return (
    <>
      <SendGiftDialog
        open={isGiftModalOpen}
        onOpenChange={setIsGiftModalOpen}
        onSendGift={handleSendGift}
      />

      <QuickAddEmojiDialog
        open={mediaModals.isQuickAddEmojiOpen}
        onOpenChange={mediaModals.setIsQuickAddEmojiOpen}
        activeColony={activeColony}
        quickEmojiName={mediaModals.quickEmojiName}
        setQuickEmojiName={mediaModals.setQuickEmojiName}
        quickEmojiCode={mediaModals.quickEmojiCode}
        setQuickEmojiCode={mediaModals.setQuickEmojiCode}
        quickEmojiUrl={mediaModals.quickEmojiUrl}
        setQuickEmojiUrl={mediaModals.setQuickEmojiUrl}
        isSubmittingServerMedia={mediaModals.isSubmittingServerMedia}
        onQuickAddEmoji={mediaModals.handleQuickAddEmoji}
      />

      <QuickAddStickerDialog
        open={mediaModals.isQuickAddStickerOpen}
        onOpenChange={mediaModals.setIsQuickAddStickerOpen}
        activeColony={activeColony}
        quickStickerName={mediaModals.quickStickerName}
        setQuickStickerName={mediaModals.setQuickStickerName}
        quickStickerUrl={mediaModals.quickStickerUrl}
        setQuickStickerUrl={mediaModals.setQuickStickerUrl}
        isSubmittingServerMedia={mediaModals.isSubmittingServerMedia}
        onQuickAddSticker={mediaModals.handleQuickAddSticker}
      />

      <CreateOrJoinColonyDialog
        open={colonyModals.isCreateHubOpen}
        onOpenChange={colonyModals.setIsCreateHubOpen}
        newServerName={colonyModals.newHubName}
        setNewServerName={colonyModals.setNewHubName}
        newServerDesc={colonyModals.newHubDesc}
        setNewServerDesc={colonyModals.setNewHubDesc}
        newServerIconUrl={colonyModals.newHubIconUrl}
        setNewServerIconUrl={colonyModals.setNewHubIconUrl}
        isPublic={colonyModals.newHubIsPublic}
        setIsPublic={colonyModals.setNewHubIsPublic}
        joinInviteCode={colonyModals.joinInviteCode}
        setJoinInviteCode={colonyModals.setJoinInviteCode}
        isJoiningServer={colonyModals.isJoiningColony}
        onCreateServerSubmit={colonyModals.handleCreateHubSubmit}
        onJoinServer={colonyModals.handleJoinColony}
        t={t}
      />

      <ColonySettingsDialog
        isOpen={colonyModals.isServerSettingsOpen}
        initialSection={colonyModals.serverSettingsSection}
        onClose={() => colonyModals.setIsServerSettingsOpen(false)}
        activeColony={activeColony}
        currentUser={currentUser}
        members={members}
        channels={channels}
        onUpdateColony={onUpdateColony}
        onDeleteHub={(hub) => colonyModals.setColonyToDelete(hub)}
        onLeaveHub={(hub) => colonyModals.setColonyToLeave(hub)}
        onOpenWebhooks={onOpenWebhooks}
        onUpdateMembers={setMembers}
        onNavigateToApps={onNavigateToApps}
      />

      <EditColonyDialog
        serverToEdit={colonyModals.colonyToEdit}
        onClose={() => colonyModals.setColonyToEdit(null)}
        editServerName={colonyModals.editHubName}
        setEditServerName={colonyModals.setEditHubName}
        editServerDesc={colonyModals.editHubDesc}
        setEditServerDesc={colonyModals.setEditHubDesc}
        onEditServerSubmit={colonyModals.handleEditHubSubmit}
        t={t}
      />

      <DeleteColonyDialog
        serverToDelete={colonyModals.colonyToDelete}
        onClose={() => colonyModals.setColonyToDelete(null)}
        onDeleteConfirm={colonyModals.handleDeleteHubConfirm}
        t={t}
      />

      <LeaveColonyDialog
        colonyToLeave={colonyModals.colonyToLeave}
        onClose={() => colonyModals.setColonyToLeave(null)}
        onLeaveConfirm={colonyModals.handleLeaveHubConfirm}
        t={t}
      />
    </>
  );
}
