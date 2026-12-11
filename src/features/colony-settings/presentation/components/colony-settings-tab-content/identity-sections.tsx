import {
  ProfileTab,
  ColonyTagsTab,
  AnalyticsTab,
  BoostTab,
  EnterpriseSsoTab,
  EmojisTab,
  StickersTab,
  SoundboardTab,
} from '@/features/colony-settings/presentation/components/tabs/index';
import type { ColonySettingsTabContentProps } from '@/features/colony-settings/presentation/components/colony-settings-tab-content/types';

export function ColonySettingsIdentitySections(props: ColonySettingsTabContentProps) {
  const {
    section,
    activeColony,
    members,
    channels,
    t,
    onUpdateColony,
    onClose,
    onNavigateSection,
    serverTags,
    serverSettingsEditName,
    setServerSettingsEditName,
    serverSettingsEditDesc,
    setServerSettingsEditDesc,
    serverSettingsEditColor,
    setServerSettingsEditColor,
    serverSettingsEditIconUrl,
    setServerSettingsEditIconUrl,
    serverEmojis,
    setServerEmojis,
    serverStats,
    setServerStats,
  } = props;

  return (
    <>
      {/* 1. PROFIL SERVER */}
      {section === 'profile' && (
        <ProfileTab
          activeColony={activeColony}
          members={members}
          serverTags={serverTags}
          serverSettingsEditName={serverSettingsEditName}
          setServerSettingsEditName={setServerSettingsEditName}
          serverSettingsEditDesc={serverSettingsEditDesc}
          setServerSettingsEditDesc={setServerSettingsEditDesc}
          serverSettingsEditColor={serverSettingsEditColor}
          setServerSettingsEditColor={setServerSettingsEditColor}
          serverSettingsEditIconUrl={serverSettingsEditIconUrl}
          setServerSettingsEditIconUrl={setServerSettingsEditIconUrl}
          onUpdateColony={onUpdateColony}
          onClose={onClose}
          t={t}
        />
      )}

      {/* 2. TAG SERVER */}
      {section === 'colony-tag' && (
        <ColonyTagsTab
          activeColony={activeColony}
          serverTags={serverTags}
          setServerTags={props.setServerTags}
          onUpdateColony={onUpdateColony}
          onNavigateSection={onNavigateSection}
          onClose={onClose}
          t={t}
        />
      )}

      {/* 3. ENGAGEMENT */}
      {section === 'engagement' && (
        <AnalyticsTab
          activeColony={activeColony}
          serverStats={serverStats}
          setServerStats={setServerStats}
          channels={channels}
          members={members}
          onUpdateColony={onUpdateColony}
          onClose={onClose}
          t={t}
        />
      )}

      {/* 4. BOOST PERKS */}
      {section === 'boost' && (
        <BoostTab
          activeColony={activeColony}
          onUpdateColony={onUpdateColony}
          onClose={onClose}
          t={t}
        />
      )}

      {/* 4b. ENTERPRISE & SSO */}
      {section === 'enterprise-sso' && (
        <EnterpriseSsoTab
          activeColony={activeColony}
          channels={channels}
          onUpdateColony={onUpdateColony}
          t={t}
        />
      )}

      {/* 5. EMOJI */}
      {section === 'emoji' && (
        <EmojisTab
          activeColony={activeColony}
          serverEmojis={serverEmojis}
          setServerEmojis={setServerEmojis}
          onUpdateColony={onUpdateColony}
          t={t}
        />
      )}

      {/* 6. STICKERS */}
      {section === 'stickers' && (
        <StickersTab
          activeColony={activeColony}
          onUpdateColony={onUpdateColony}
          onNavigateSection={onNavigateSection}
          t={t}
        />
      )}

      {/* 7. SOUNDBOARD */}
      {section === 'soundboard' && (
        <SoundboardTab
          activeColony={activeColony}
          onUpdateColony={onUpdateColony}
          t={t}
        />
      )}
    </>
  );
}
