import {
  AlertTriangle,
  Pause,
  Play,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsBanner,
} from '@/shared/ui/settings-ui';
import { useTranslation } from '@/core/i18n/index';
import type { Colony, ColonyChannel, ColonyMember } from '@/features/chat/domain/entities/chat-types';
import { useChannelInvites } from '@/features/channels/presentation/components/channel-settings/invites/use-channel-invites';
import { InvitesTable } from '@/features/channels/presentation/components/channel-settings/invites/invites-table';
import { SecurityActionsDialog } from '@/features/channels/presentation/components/channel-settings/invites/security-actions-dialog';
import { InviteFriendsDialog } from '@/features/channels/presentation/components/channel-settings/invites/invite-friends-dialog';

export interface ChannelInvitesTabProps {
  channel: ColonyChannel;
  activeColony?: Colony | null;
  members?: ColonyMember[];
}

export function ChannelInvitesTab({
  channel,
  activeColony,
  members = [],
}: ChannelInvitesTabProps) {
  const { t } = useTranslation();
  const serverName = activeColony?.name || 'Server';
  const {
    invites,
    copiedCode,
    isSecurityModalOpen,
    setIsSecurityModalOpen,
    pauseDuration,
    setPauseDuration,
    securityPauseInvites,
    setSecurityPauseInvites,
    securityPauseDMs,
    setSecurityPauseDMs,
    isPaused,
    isInviteFriendsOpen,
    setIsInviteFriendsOpen,
    searchQuery,
    setSearchQuery,
    invitedUserIds,
    isCopiedActiveInvite,
    isEditLinkOpen,
    setIsEditLinkOpen,
    customExpiry,
    setCustomExpiry,
    customMaxUses,
    setCustomMaxUses,
    handleCopyInvite,
    handleCopyActiveInviteUrl,
    handleRevoke,
    handleSaveSecurityActions,
    handleInviteFriend,
    handleGenerateNewInvite,
    formatRemainingTime,
    filteredMembers,
    customExpiryLabel,
    activeInviteUrl,
  } = useChannelInvites({ channel, activeColony, members, t });

  return (
    <div className="w-full space-y-6">
      <SettingsPageHeader
        title={t('Invites')}
        description={
          <>
            {t("Here's a list of all active invite links. You can revoke any one or")}{' '}
            <button
              type="button"
              onClick={() => setIsInviteFriendsOpen(true)}
              className="text-primary hover:underline font-semibold cursor-pointer"
            >
              {t('create one.')}
            </button>
          </>
        }
        actions={
          <>
            <SettingsButton
              variant={isPaused ? 'warning' : 'destructive'}
              onClick={() => {
                setSecurityPauseInvites(isPaused);
                setIsSecurityModalOpen(true);
              }}
            >
              {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{isPaused ? t('Invites Paused ({{duration}})', { duration: pauseDuration }) : t('Pause Invites')}</span>
            </SettingsButton>

            <SettingsButton
              variant="primary"
              onClick={() => setIsInviteFriendsOpen(true)}
            >
              {t('Create Invite Link')}
            </SettingsButton>
          </>
        }
      />

      {isPaused && (
        <SettingsBanner tone="warning" icon={<AlertTriangle className="w-4 h-4" />}>
          {t('Undangan colony sedang dijeda. Pengguna baru tidak dapat bergabung menggunakan tautan undangan.')}
        </SettingsBanner>
      )}

      <InvitesTable
        invites={invites}
        copiedCode={copiedCode}
        handleCopyInvite={handleCopyInvite}
        handleRevoke={handleRevoke}
        formatRemainingTime={formatRemainingTime}
        t={t}
      />

      <SecurityActionsDialog
        isOpen={isSecurityModalOpen}
        onOpenChange={setIsSecurityModalOpen}
        pauseDuration={pauseDuration}
        setPauseDuration={setPauseDuration}
        securityPauseInvites={securityPauseInvites}
        setSecurityPauseInvites={setSecurityPauseInvites}
        securityPauseDMs={securityPauseDMs}
        setSecurityPauseDMs={setSecurityPauseDMs}
        onSave={handleSaveSecurityActions}
        t={t}
      />

      <InviteFriendsDialog
        isOpen={isInviteFriendsOpen}
        onOpenChange={setIsInviteFriendsOpen}
        serverName={serverName}
        channelName={channel.name}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        filteredMembers={filteredMembers}
        invitedUserIds={invitedUserIds}
        handleInviteFriend={handleInviteFriend}
        activeInviteUrl={activeInviteUrl}
        isCopiedActiveInvite={isCopiedActiveInvite}
        handleCopyActiveInviteUrl={handleCopyActiveInviteUrl}
        customExpiryLabel={customExpiryLabel}
        isEditLinkOpen={isEditLinkOpen}
        setIsEditLinkOpen={setIsEditLinkOpen}
        customExpiry={customExpiry}
        setCustomExpiry={setCustomExpiry}
        customMaxUses={customMaxUses}
        setCustomMaxUses={setCustomMaxUses}
        handleGenerateNewInvite={handleGenerateNewInvite}
        t={t}
      />
    </div>
  );
}
