import { useTranslation } from '@/core/i18n/index';
import type { SettingsSection, UserSettingsModalProps } from '@/features/user-settings/domain/entities/index';
import {
  AccountTab,
  FamilyCenterTab,
  PrivacyTab,
  PermissionsTab,
  NotificationsTab,
  BillingTab,
  VoiceVideoTab,
  AppearanceTab,
  AccessibilityTab,
  SystemTab,
  LanguageTab,
  GamesAppsTab,
  DeveloperTab,
} from '@/features/user-settings/presentation/components/tabs/index';

interface UserSettingsTabContentProps {
  activeSection: SettingsSection;
  setActiveSection: (section: SettingsSection) => void;
  open: boolean;
  currentUser: UserSettingsModalProps['currentUser'];
  currentUserName: string;
  onSaveDisplayName: UserSettingsModalProps['onSaveDisplayName'];
  isSavingDisplayName?: boolean;
  onSaveUsername: UserSettingsModalProps['onSaveUsername'];
  isSavingUsername?: boolean;
  onOpenEditProfile?: () => void;
  onLogout: () => void;
  theme: UserSettingsModalProps['theme'];
  setTheme: UserSettingsModalProps['setTheme'];
  colonies?: UserSettingsModalProps['colonies'];
}

export function UserSettingsTabContent({
  activeSection,
  setActiveSection,
  open,
  currentUser,
  currentUserName,
  onSaveDisplayName,
  isSavingDisplayName,
  onSaveUsername,
  isSavingUsername,
  onOpenEditProfile,
  onLogout,
  theme,
  setTheme,
  colonies,
}: UserSettingsTabContentProps) {
  const { locale, setLocale } = useTranslation();
  return (
    <>
        {(activeSection === 'account-family' || activeSection === 'family') && (
          <FamilyCenterTab onBack={() => setActiveSection('account')} />
        )}

        {(activeSection === 'account' ||
          (activeSection.startsWith('account-') && activeSection !== 'account-family')) && (
          <AccountTab
            currentUser={currentUser}
            currentUserName={currentUserName}
            onSaveDisplayName={onSaveDisplayName}
            isSavingDisplayName={isSavingDisplayName}
            onSaveUsername={onSaveUsername}
            isSavingUsername={isSavingUsername}
            onNavigateSection={(id) => setActiveSection(id as SettingsSection)}
            onOpenEditProfile={onOpenEditProfile}
            open={open}
            onLogout={onLogout}
          />
        )}

        {(activeSection === 'privacy' || activeSection.startsWith('privacy-')) && (
          <PrivacyTab
            activeSection={activeSection}
            onNavigateSection={(id) => setActiveSection(id as SettingsSection)}
          />
        )}

        {(activeSection === 'permissions' || activeSection.startsWith('permissions-')) && (
          <PermissionsTab
            onNavigateSection={(id) => setActiveSection(id as SettingsSection)}
          />
        )}

        {(activeSection === 'notifications' || activeSection.startsWith('notifications-')) && <NotificationsTab />}

        {(activeSection === 'nitro' ||
          activeSection === 'boost' ||
          activeSection === 'subscriptions' ||
          activeSection === 'gifts' ||
          activeSection === 'billing' ||
          activeSection.startsWith('gift-') ||
          activeSection.startsWith('billing-')) && (
          <BillingTab
            activeSection={
              activeSection.startsWith('gift-')
                ? 'gifts'
                : activeSection.startsWith('billing-')
                ? 'billing'
                : (activeSection as 'nitro' | 'boost' | 'subscriptions' | 'gifts' | 'billing')
            }
            theme={theme}
          />
        )}

        {(activeSection === 'voice' ||
          activeSection === 'camera' ||
          activeSection.startsWith('voice-')) && (
          <VoiceVideoTab
            onNavigateSection={(id) => setActiveSection(id as SettingsSection)}
          />
        )}

        {(activeSection === 'appearance' || activeSection.startsWith('appearance-')) && (
          <AppearanceTab
            theme={theme}
            setTheme={setTheme}
            onNavigateSection={(id) => setActiveSection(id as SettingsSection)}
          />
        )}

        {(activeSection === 'accessibility' || activeSection.startsWith('accessibility-')) && (
          <AccessibilityTab
            theme={theme}
            onNavigateSection={(id) => setActiveSection(id as SettingsSection)}
            currentUser={currentUser}
            currentUserName={currentUserName}
          />
        )}

        {(activeSection === 'system' || activeSection === 'keybinds' || activeSection.startsWith('system-')) && (
          <SystemTab activeSection={activeSection} />
        )}

        {activeSection === 'language' && (
          <LanguageTab locale={locale} setLocale={setLocale} />
        )}

        {(activeSection === 'registered_games' ||
          activeSection.startsWith('registered-') ||
          activeSection === 'activity_privacy' ||
          activeSection.startsWith('activity-') ||
          activeSection === 'overlay' ||
          activeSection.startsWith('overlay-') ||
          activeSection === 'connected_apps' ||
          activeSection.startsWith('connected-')) && (
          <GamesAppsTab
            activeSection={activeSection}
            currentUser={currentUser}
            currentUserName={currentUserName}
            onNavigateSection={(id) => setActiveSection(id as SettingsSection)}
            colonies={colonies}
          />
        )}

        {activeSection === 'developer' && <DeveloperTab />}
    </>
  );
}
