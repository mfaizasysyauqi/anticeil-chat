import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { FloatingSaveBar } from '@/shared/ui/floating-save-bar';
import { userSettingsApi } from '@/shared/api/user-settings/user-settings-api';
import { securityApi } from '@/shared/api/user-settings/security-api';
import { TwoPaneSettingsDialog } from '@/shared/ui/two-pane-settings-dialog';
import { useTranslation } from '@/core/i18n/index';
import type { SettingsSection, UserSettingsModalProps } from '@/shared/contracts/user-settings/index';
import { buildUserSettingsNavGroups } from '@/shared/ui/user-settings/user-settings-nav-groups.tsx';
import { UserSettingsSidebarHeader } from '@/shared/ui/user-settings/user-settings-sidebar-header.tsx';
import { UserSettingsFooterAction } from '@/shared/ui/user-settings/user-settings-footer-action.tsx';
import { UserSettingsAuthRequired } from '@/shared/ui/user-settings/user-settings-auth-required.tsx';
import { UserSettingsTabContent } from '@/shared/ui/user-settings/user-settings-tab-content.tsx';

export function UserSettingsModal({
  open,
  onOpenChange,
  currentUser,
  currentUserName,
  onSaveDisplayName,
  isSavingDisplayName = false,
  onSaveUsername,
  isSavingUsername = false,
  theme,
  setTheme,
  onGoogleSignIn,
  onLogout,
  initialSection = 'account',
  onOpenEditProfile,
  colonies = [],
}: UserSettingsModalProps) {
  const { t, setLocale } = useTranslation();
  const [activeSection, setActiveSection] = useState<SettingsSection>(
    (initialSection as SettingsSection) || 'account',
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSavingChanges, setIsSavingChanges] = useState(false);
  const [draftResetVersion, setDraftResetVersion] = useState(0);
  const [familyTabEnabled, setFamilyTabEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('anticeil_family_tab_enabled') !== 'false';
    } catch {
      return true;
    }
  });
  const [pendingFamilyCount, setPendingFamilyCount] = useState(0);
  const closingForPreviewRef = useRef(false);

  const applyBaselineLiveEffects = useCallback(
    (snap: ReturnType<typeof userSettingsApi.revertDraftSession>) => {
      if (!snap) return;
      const targetTheme =
        snap.themeMode === 'light' ||
        snap.themeMode === 'midnight' ||
        snap.themeMode === 'darker' ||
        snap.themeMode === 'dark' ||
        snap.themeMode === 'system'
          ? snap.themeMode
          : 'dark';
      setTheme(targetTheme);
      setLocale(snap.locale === 'en' ? 'en' : 'id');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_theme_refresh'));
        window.dispatchEvent(
          new CustomEvent('anticeil_app_icon_changed', {
            detail: { icon: snap.appIcon || 'default' },
          }),
        );
        if (snap.voiceSettings) {
          try {
            window.dispatchEvent(
              new CustomEvent('anticeil_voice_settings_changed', {
                detail: JSON.parse(snap.voiceSettings),
              }),
            );
          } catch {}
        }
      }
    },
    [setTheme, setLocale],
  );

  const handleResetSettings = useCallback(
    (silent = false) => {
      const snap = userSettingsApi.revertDraftSession();
      applyBaselineLiveEffects(snap);
      setHasUnsavedChanges(false);
      setDraftResetVersion((v) => v + 1);
      if (!silent) {
        toast.info(t('Perubahan pengaturan dibatalkan.'));
      }
    },
    [applyBaselineLiveEffects, t],
  );

  const handleSaveSettings = useCallback(async () => {
    setIsSavingChanges(true);
    try {
      await userSettingsApi.commitDraftSession();
      setHasUnsavedChanges(false);
      toast.success(t('Perubahan pengaturan berhasil disimpan!'));
    } catch {
      toast.error(t('Gagal menyimpan pengaturan.'));
    } finally {
      setIsSavingChanges(false);
    }
  }, [t]);

  useEffect(() => {
    const markPreviewClose = () => {
      closingForPreviewRef.current = true;
    };
    window.addEventListener('anticeil_enter_appearance_preview', markPreviewClose);
    return () => {
      window.removeEventListener('anticeil_enter_appearance_preview', markPreviewClose);
    };
  }, []);

  useEffect(() => {
    if (open && currentUser) {
      closingForPreviewRef.current = false;
      userSettingsApi.beginDraftSession();
      setHasUnsavedChanges(false);
      securityApi
        .getFamilyState()
        .then((res) => {
          setFamilyTabEnabled(res.familyTabEnabled !== false);
          setPendingFamilyCount(Array.isArray(res.pendingIncoming) ? res.pendingIncoming.length : 0);
        })
        .catch(() => {});
    } else if (!open) {
      if (!closingForPreviewRef.current && userSettingsApi.isDraftDirty()) {
        const snap = userSettingsApi.revertDraftSession();
        applyBaselineLiveEffects(snap);
      }
      userSettingsApi.endDraftSession();
      setHasUnsavedChanges(false);
    }
  }, [open, currentUser, applyBaselineLiveEffects]);

  useEffect(() => {
    if (!open) return;
    const syncDirty = () => {
      setHasUnsavedChanges(userSettingsApi.isDraftDirty());
    };
    const syncFamilyNav = () => {
      try {
        setFamilyTabEnabled(localStorage.getItem('anticeil_family_tab_enabled') !== 'false');
      } catch {}
      securityApi
        .getFamilyState()
        .then((res) => {
          setFamilyTabEnabled(res.familyTabEnabled !== false);
          setPendingFamilyCount(Array.isArray(res.pendingIncoming) ? res.pendingIncoming.length : 0);
        })
        .catch(() => {});
    };
    window.addEventListener('anticeil_settings_draft_changed', syncDirty);
    window.addEventListener('anticeil_voice_settings_changed', syncDirty);
    window.addEventListener('anticeil_family_updated', syncFamilyNav);
    return () => {
      window.removeEventListener('anticeil_settings_draft_changed', syncDirty);
      window.removeEventListener('anticeil_voice_settings_changed', syncDirty);
      window.removeEventListener('anticeil_family_updated', syncFamilyNav);
    };
  }, [open]);

  const handleDialogOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && !closingForPreviewRef.current && userSettingsApi.isDraftDirty()) {
        handleResetSettings(true);
      }
      if (!nextOpen) {
        userSettingsApi.endDraftSession();
      }
      onOpenChange(nextOpen);
    },
    [handleResetSettings, onOpenChange],
  );

  useEffect(() => {
    if (open && initialSection) {
      setActiveSection(initialSection as SettingsSection);
    }
  }, [open, initialSection]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const url = new URL(window.location.href);

    if (open) {
      if (url.searchParams.get('settings') === activeSection) return;
      url.searchParams.set('settings', activeSection);
    } else {
      if (!url.searchParams.has('settings')) return;
      url.searchParams.delete('settings');
    }

    window.history.replaceState({}, '', url.toString());
  }, [open, activeSection]);

  useEffect(() => {
    if (!open || !activeSection || typeof document === 'undefined') return;
    const raf = requestAnimationFrame(() => {
      const el = document.getElementById(activeSection);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(raf);
  }, [open, activeSection]);

  // Strict auth guard: Automatically close settings and prompt login if user is not authenticated
  useEffect(() => {
    if (open && !currentUser) {
      onOpenChange(false);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_open_auth_dialog'));
      }
    }
  }, [open, currentUser, onOpenChange]);
  const [searchQuery, setSearchQuery] = useState('');

  // Full Discord settings navigation groups
  const allGroups = useMemo(
    () => buildUserSettingsNavGroups({ t, familyTabEnabled, activeSection, pendingFamilyCount }),
    [t, familyTabEnabled, activeSection, pendingFamilyCount],
  );

  // Filter groups by search query (matches parent items AND sub-sections like Camera, Soundboard)
  const filteredGroups = useMemo(() => {
    if (!searchQuery.trim()) return allGroups;
    const query = searchQuery.toLowerCase().trim();
    return allGroups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.label.toLowerCase().includes(query) ||
            item.subItems?.some((sub) => sub.label.toLowerCase().includes(query)),
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [allGroups, searchQuery]);

  return (
    <TwoPaneSettingsDialog
      open={open}
      onOpenChange={handleDialogOpenChange}
      title={t('User Settings')}
      groups={filteredGroups}
      activeSection={activeSection}
      contentClassName={
        currentUser &&
        (activeSection === 'accessibility' ||
          activeSection.startsWith('accessibility-'))
          ? 'pt-0!'
          : undefined
      }
      onSectionChange={(id) => {
        if (!currentUser) {
          onOpenChange(false);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('anticeil_open_auth_dialog'));
          } else if (onGoogleSignIn) {
            onGoogleSignIn();
          }
          return;
        }
        const target = id === 'keybinds' ? 'system' : id;
        setActiveSection(target as SettingsSection);
      }}
      sidebarHeader={
          <UserSettingsSidebarHeader
            currentUser={currentUser}
            currentUserName={currentUserName}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onOpenEditProfile={onOpenEditProfile}
          />
      }
      footerAction={
          <UserSettingsFooterAction
            currentUser={currentUser}
            onOpenChange={onOpenChange}
            onLogout={onLogout}
            onGoogleSignIn={onGoogleSignIn}
          />
      }
    >
      <div className="space-y-6 w-full">
        {!currentUser ? (
          <UserSettingsAuthRequired onOpenChange={onOpenChange} onGoogleSignIn={onGoogleSignIn} />
        ) : (
          <React.Fragment key={draftResetVersion}>
            <UserSettingsTabContent
              activeSection={activeSection}
              setActiveSection={setActiveSection}
              open={open}
              currentUser={currentUser}
              currentUserName={currentUserName}
              onSaveDisplayName={onSaveDisplayName}
              isSavingDisplayName={isSavingDisplayName}
              onSaveUsername={onSaveUsername}
              isSavingUsername={isSavingUsername}
              onOpenEditProfile={onOpenEditProfile}
              onLogout={onLogout}
              theme={theme}
              setTheme={setTheme}
              colonies={colonies}
            />
          </React.Fragment>
        )}
      </div>

      <FloatingSaveBar
        open={hasUnsavedChanges}
        message={t('Perubahan akan langsung disimpan ke pengaturan akun Anda.')}
        shortMessage={t('Simpan perubahan?')}
        resetLabel={t('Batal')}
        onReset={() => handleResetSettings(false)}
        onSave={() => void handleSaveSettings()}
        isSaving={isSavingChanges}
        saveVariant="teal"
      />
    </TwoPaneSettingsDialog>
  );
}
