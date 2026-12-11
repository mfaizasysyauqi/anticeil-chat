import { ColonySettingsIdentitySections } from './colony-settings-tab-content/identity-sections';
import { ColonySettingsModerationSections } from './colony-settings-tab-content/moderation-sections';
import { ColonySettingsCommunitySections } from './colony-settings-tab-content/community-sections';
import type { ColonySettingsTabContentProps } from './colony-settings-tab-content/types';

export function ColonySettingsTabContent(props: ColonySettingsTabContentProps) {
  return (
    <div className="w-full space-y-6">
      <ColonySettingsIdentitySections {...props} />
      <ColonySettingsModerationSections {...props} />
      <ColonySettingsCommunitySections {...props} />
    </div>
  );
}
