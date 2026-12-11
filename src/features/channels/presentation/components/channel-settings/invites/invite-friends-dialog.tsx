import {
  SettingsButton,
  SettingsInput,
  SettingsSearchInput,
  SettingsField,
  SettingsSelectTrigger,
  SettingsSelectContent,
  SettingsCard,
} from '@/shared/ui/settings-ui';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/ui/dialog';
import {
  Select,
  SelectItem,
  SelectValue,
} from '@/shared/ui/select';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import type { ColonyMember } from '@/features/chat/domain/entities/chat-types';

interface InviteFriendsDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  serverName: string;
  channelName: string;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  filteredMembers: ColonyMember[];
  invitedUserIds: Set<string>;
  handleInviteFriend: (memberId: string, memberName: string) => void;
  activeInviteUrl: string;
  isCopiedActiveInvite: boolean;
  handleCopyActiveInviteUrl: () => void;
  customExpiryLabel: string;
  isEditLinkOpen: boolean;
  setIsEditLinkOpen: (updater: (prev: boolean) => boolean) => void;
  customExpiry: string;
  setCustomExpiry: (value: string) => void;
  customMaxUses: number;
  setCustomMaxUses: (value: number) => void;
  handleGenerateNewInvite: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function InviteFriendsDialog({
  isOpen,
  onOpenChange,
  serverName,
  channelName,
  searchQuery,
  setSearchQuery,
  filteredMembers,
  invitedUserIds,
  handleInviteFriend,
  activeInviteUrl,
  isCopiedActiveInvite,
  handleCopyActiveInviteUrl,
  customExpiryLabel,
  isEditLinkOpen,
  setIsEditLinkOpen,
  customExpiry,
  setCustomExpiry,
  customMaxUses,
  setCustomMaxUses,
  handleGenerateNewInvite,
  t,
}: InviteFriendsDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="bg-background text-foreground border border-border p-5 rounded-2xl space-y-3.5">
        <DialogHeader className="space-y-1">
          <DialogTitle className="text-base font-bold text-foreground">
            {t('Invite friends to {{name}}\'s server', { name: serverName })}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Recipients will land in #{{channel}}', { channel: channelName })}
          </DialogDescription>
        </DialogHeader>

        <SettingsSearchInput
          value={searchQuery}
          onValueChange={setSearchQuery}
          placeholder={t('Search for friends')}
        />

        <div className="max-h-60 overflow-y-auto space-y-1 custom-scrollbar pr-1">
          {filteredMembers.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              {t('Tidak ada teman atau anggota ditemukan.')}
            </div>
          ) : (
            filteredMembers.map((member) => {
              const isInvited = invitedUserIds.has(member.id);
              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between p-2 rounded-xl border border-transparent hover:border-border/70 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CommunityAvatar
                      name={member.name || 'Member'}
                      imageUrl={member.avatar}
                      size={32}
                      showStatus
                      status={member.status || 'online'}
                    />
                    <div className="min-w-0 flex-1">
                      <DisplayNameText
                        name={member.name}
                        userId={member.id}
                        className="text-xs font-bold text-foreground truncate block"
                      />
                      <span className="text-xss text-muted-foreground truncate block">
                        {member.customStatus || member.email || member.role || t('Member')}
                      </span>
                    </div>
                  </div>

                  <SettingsButton
                    size="xs"
                    variant={isInvited ? 'success' : 'outline'}
                    onClick={() => handleInviteFriend(member.id, member.name || t('Teman'))}
                    disabled={isInvited}
                    className="shrink-0"
                  >
                    {isInvited ? t('Sent') : t('Invite')}
                  </SettingsButton>
                </div>
              );
            })
          )}
        </div>

        <div className="pt-2 border-t border-border/60 space-y-2">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block">
            {t('Or, send a colony invite link to a friend')}
          </span>
          <div className="flex items-center gap-2">
            <SettingsInput
              type="text"
              readOnly
              value={activeInviteUrl}
              className="flex-1 font-mono select-all"
            />
            <SettingsButton
              variant={isCopiedActiveInvite ? 'success' : 'primary'}
              size="sm"
              onClick={handleCopyActiveInviteUrl}
              className="shrink-0"
            >
              {isCopiedActiveInvite ? t('Copied') : t('Copy')}
            </SettingsButton>
          </div>

          <div className="flex items-center justify-between text-xss text-muted-foreground pt-0.5">
            <span>{t('Your invite link expires in {{label}}.', { label: customExpiryLabel })}</span>
            <button
              type="button"
              onClick={() => setIsEditLinkOpen((prev) => !prev)}
              className="text-primary hover:underline font-semibold cursor-pointer"
            >
              {t('Edit invite link.')}
            </button>
          </div>

          {isEditLinkOpen && (
            <SettingsCard padding="sm" className="space-y-3 animate-in fade-in-50 duration-150">
              <div className="grid grid-cols-2 gap-3">
                <SettingsField label={t('Expire After')}>
                  <Select value={customExpiry} onValueChange={setCustomExpiry}>
                    <SettingsSelectTrigger className="h-8">
                      <SelectValue />
                    </SettingsSelectTrigger>
                    <SettingsSelectContent>
                      <SelectItem value="30m">{t('30 minutes')}</SelectItem>
                      <SelectItem value="1h">{t('1 hour')}</SelectItem>
                      <SelectItem value="6h">{t('6 hours')}</SelectItem>
                      <SelectItem value="1d">{t('1 day')}</SelectItem>
                      <SelectItem value="7d">{t('7 days')}</SelectItem>
                      <SelectItem value="never">{t('Never')}</SelectItem>
                    </SettingsSelectContent>
                  </Select>
                </SettingsField>
                <SettingsField label={t('Max Number of Uses')}>
                  <Select value={String(customMaxUses)} onValueChange={(val) => setCustomMaxUses(Number(val))}>
                    <SettingsSelectTrigger className="h-8">
                      <SelectValue />
                    </SettingsSelectTrigger>
                    <SettingsSelectContent>
                      <SelectItem value="0">{t('No limit')}</SelectItem>
                      <SelectItem value="1">{t('1 use')}</SelectItem>
                      <SelectItem value="5">{t('5 uses')}</SelectItem>
                      <SelectItem value="10">{t('10 uses')}</SelectItem>
                      <SelectItem value="25">{t('25 uses')}</SelectItem>
                      <SelectItem value="50">{t('50 uses')}</SelectItem>
                      <SelectItem value="100">{t('100 uses')}</SelectItem>
                    </SettingsSelectContent>
                  </Select>
                </SettingsField>
              </div>
              <div className="flex justify-end">
                <SettingsButton
                  size="xs"
                  variant="primary"
                  onClick={handleGenerateNewInvite}
                >
                  {t('Generate a New Link')}
                </SettingsButton>
              </div>
            </SettingsCard>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
