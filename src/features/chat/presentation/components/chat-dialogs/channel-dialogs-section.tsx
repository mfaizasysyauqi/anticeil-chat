import type { Colony, ColonyChannel, ColonyMember } from '@/core/types';
import { useChannelModals } from '@/shared/hooks/channels/use-channel-modals';
import { CreateChannelDialog } from '@/shared/ui/channels/create-channel-dialog';
import { EditChannelDialog } from '@/shared/ui/channels/edit-channel-dialog';
import { DeleteChannelDialog } from '@/shared/ui/channels/delete-channel-dialog';
import { DmSearchDialog } from '@/shared/ui/channels/dm-search-dialog';
import { CreateGroupDmDialog } from '@/shared/ui/channels/create-group-dm-dialog';
import { CreateCategoryDialog } from '@/shared/ui/channels/create-category-dialog';;;;
import { WebhookDialog } from '@/shared/webhooks';

type Translator = (key: string, params?: Record<string, any>) => string;

export function ChannelDialogsSection({
  channelModals,
  activeColony,
  activeChannel,
  colonyChannels,
  members,
  currentUser,
  setActiveChannelId,
  isDmSearchOpen,
  setIsDmSearchOpen,
  dmSearchQuery,
  setDmSearchQuery,
  dmChannels,
  friends,
  realFriends,
  isCreateGroupDmOpen,
  setIsCreateGroupDmOpen,
  handleCreateGroupDM,
  setActiveColonyId,
  handleStartDM,
  t,
}: {
  channelModals: ReturnType<typeof useChannelModals>;
  activeColony: Colony | null;
  activeChannel: ColonyChannel | null;
  colonyChannels: ColonyChannel[];
  members: ColonyMember[];
  currentUser: any;
  setActiveChannelId: (id: string) => void;
  isDmSearchOpen: boolean;
  setIsDmSearchOpen: (open: boolean) => void;
  dmSearchQuery: string;
  setDmSearchQuery: (q: string) => void;
  dmChannels: ColonyChannel[];
  friends?: any;
  realFriends?: any[];
  isCreateGroupDmOpen: boolean;
  setIsCreateGroupDmOpen?: (open: boolean) => void;
  handleCreateGroupDM?: (name: string, memberIds: string[]) => void;
  setActiveColonyId: (id: string) => void;
  handleStartDM: (member: ColonyMember) => void;
  t: Translator;
}) {
  return (
    <>
      <WebhookDialog
        isOpen={channelModals.isWebhookDialogOpen}
        onClose={() => channelModals.setIsWebhookDialogOpen(false)}
        activeChannel={activeChannel}
        colonyChannels={colonyChannels}
        activeColony={activeColony}
        onSelectChannel={(chId) => setActiveChannelId(chId)}
        onCreateChannel={() => channelModals.setIsCreateChannelOpen(true)}
      />

      <CreateChannelDialog
        open={channelModals.isCreateChannelOpen}
        onOpenChange={channelModals.setIsCreateChannelOpen}
        activeColony={activeColony}
        newChannelCategory={channelModals.newChannelCategory}
        newChannelType={channelModals.newChannelType}
        setNewChannelType={channelModals.setNewChannelType}
        newChannelName={channelModals.newChannelName}
        setNewChannelName={channelModals.setNewChannelName}
        newChannelIsPrivate={channelModals.newChannelIsPrivate}
        setNewChannelIsPrivate={channelModals.setNewChannelIsPrivate}
        onCreateChannelSubmit={channelModals.handleCreateChannelSubmit}
        categories={channelModals.categories}
        roles={(activeColony as any)?.roles || []}
        targetCategoryId={channelModals.targetCategoryId}
        setTargetCategoryId={channelModals.setTargetCategoryId}
        t={t}
      />

      <CreateCategoryDialog
        open={channelModals.isCreateCategoryOpen}
        onOpenChange={channelModals.setIsCreateCategoryOpen}
        categoryName={channelModals.newCategoryName}
        setCategoryName={channelModals.setNewCategoryName}
        onSubmit={channelModals.handleCreateCategorySubmit}
        t={t}
      />

      <EditChannelDialog
        channelToEdit={channelModals.channelToEdit}
        onClose={() => channelModals.setChannelToEdit(null)}
        editChannelType={channelModals.editChannelType}
        setEditChannelType={channelModals.setEditChannelType}
        editChannelName={channelModals.editChannelName}
        setEditChannelName={channelModals.setEditChannelName}
        editChannelDesc={channelModals.editChannelDesc}
        setEditChannelDesc={channelModals.setEditChannelDesc}
        onEditChannelSubmit={channelModals.handleEditChannelSubmit}
        t={t}
      />

      <DeleteChannelDialog
        channelToDelete={channelModals.channelToDelete}
        onClose={() => channelModals.setChannelToDelete(null)}
        onDeleteConfirm={channelModals.handleDeleteChannelConfirm}
        t={t}
      />

      <DmSearchDialog
        open={isDmSearchOpen}
        onOpenChange={setIsDmSearchOpen}
        dmSearchQuery={dmSearchQuery}
        setDmSearchQuery={setDmSearchQuery}
        dmChannels={dmChannels}
        members={members}
        currentUser={currentUser}
        onSelectDmChannel={(channelId) => {
          setActiveColonyId('anticeil');
          setActiveChannelId(channelId);
        }}
        onStartDM={handleStartDM}
        onOpenCreateGroupDm={setIsCreateGroupDmOpen ? () => setIsCreateGroupDmOpen(true) : undefined}
        t={t}
      />

      {setIsCreateGroupDmOpen && handleCreateGroupDM && (
        <CreateGroupDmDialog
          open={isCreateGroupDmOpen}
          onOpenChange={setIsCreateGroupDmOpen}
          friends={realFriends && realFriends.length > 0 ? realFriends : (friends?.allFriends || [])}
          currentUser={currentUser}
          onCreateGroupDm={handleCreateGroupDM}
          t={t}
        />
      )}
    </>
  );
}
