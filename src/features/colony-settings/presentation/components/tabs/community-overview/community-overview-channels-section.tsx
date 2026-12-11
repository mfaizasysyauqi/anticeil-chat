import type { Dispatch, SetStateAction } from 'react';
import {
  SettingsSelectContent,
  SettingsSelectTrigger,
} from '@/shared/ui/settings-ui';
import {
  Select,
  SelectItem,
  SelectValue,
} from '@/shared/ui/select';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';

interface CommunityOverviewChannelsSectionProps {
  channels: ColonyChannel[];
  rulesChannelId: string;
  setRulesChannelId: Dispatch<SetStateAction<string>>;
  communityUpdatesChannelId: string;
  setCommunityUpdatesChannelId: Dispatch<SetStateAction<string>>;
  safetyNotificationsChannelId: string;
  setSafetyNotificationsChannelId: Dispatch<SetStateAction<string>>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function CommunityOverviewChannelsSection({
  channels,
  rulesChannelId,
  setRulesChannelId,
  communityUpdatesChannelId,
  setCommunityUpdatesChannelId,
  safetyNotificationsChannelId,
  setSafetyNotificationsChannelId,
  t,
}: CommunityOverviewChannelsSectionProps) {
  return (
    <>
      {/* Section 1: Rules or guidelines channel */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5 max-w-md">
          <h3 className="text-xs font-bold text-foreground">
            {t('Rules or guidelines channel')}
          </h3>
          <p className="text-2xs text-muted-foreground leading-relaxed">
            {t(
              'Please select the channel that hosts your rules. This channel will by default start from the top and will feature a special header.'
            )}
          </p>
        </div>

        <div className="w-full sm:w-56 shrink-0">
          <Select value={rulesChannelId} onValueChange={setRulesChannelId}>
            <SettingsSelectTrigger>
              <SelectValue placeholder={t('Pilih Channel Rules')} />
            </SettingsSelectTrigger>
            <SettingsSelectContent>
              {channels.map((c) => (
                <SelectItem key={c.id} value={c.id} className="text-xs">
                  #{c.name}
                </SelectItem>
              ))}
            </SettingsSelectContent>
          </Select>
        </div>
      </div>

      <div className="border-t border-border/60" />

      {/* Section 2: Community Updates Channel */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5 max-w-md">
          <h3 className="text-xs font-bold text-foreground">
            {t('Community Updates Channel')}
          </h3>
          <p className="text-2xs text-muted-foreground leading-relaxed">
            {t(
              'This is the channel where Anticeil will send relevant updates for Community admins and moderators. As some info might be sensitive, we recommend selecting a role-restricted channel.'
            )}
          </p>
          <span className="text-xss text-muted-foreground/80 block mt-1">
            {t("Optional. Without a moderator channel, raid alerts and lockdown notices won't be delivered.")}
          </span>
        </div>

        <div className="w-full sm:w-56 shrink-0">
          <Select
            value={communityUpdatesChannelId}
            onValueChange={setCommunityUpdatesChannelId}
          >
            <SettingsSelectTrigger>
              <SelectValue placeholder={t('None')} />
            </SettingsSelectTrigger>
            <SettingsSelectContent>
              <SelectItem value="none" className="text-xs">
                {t('None')}
              </SelectItem>
              {channels.map((c) => (
                <SelectItem key={c.id} value={c.id} className="text-xs">
                  #{c.name}
                </SelectItem>
              ))}
            </SettingsSelectContent>
          </Select>
        </div>
      </div>

      <div className="border-t border-border/60" />

      {/* Section 3: Safety Notifications Channel */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5 max-w-md">
          <h3 className="text-xs font-bold text-foreground">
            {t('Safety Notifications Channel')}
          </h3>
          <p className="text-2xs text-muted-foreground leading-relaxed">
            {t(
              'This is the channel where Anticeil will send you important safety updates about your colony. As some info might be sensitive, we recommend selecting a role-restricted channel.'
            )}
          </p>
        </div>

        <div className="w-full sm:w-56 shrink-0">
          <Select
            value={safetyNotificationsChannelId}
            onValueChange={setSafetyNotificationsChannelId}
          >
            <SettingsSelectTrigger>
              <SelectValue placeholder={t('Select...')} />
            </SettingsSelectTrigger>
            <SettingsSelectContent>
              <SelectItem value="none" className="text-xs">
                {t('Select...')}
              </SelectItem>
              {channels.map((c) => (
                <SelectItem key={c.id} value={c.id} className="text-xs">
                  #{c.name}
                </SelectItem>
              ))}
            </SettingsSelectContent>
          </Select>
        </div>
      </div>
    </>
  );
}
