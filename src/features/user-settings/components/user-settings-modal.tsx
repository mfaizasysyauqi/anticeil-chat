import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { FloatingSaveBar } from '@/components/ui/floating-save-bar';
import { userSettingsApi } from '../api/user-settings-api';
import { securityApi } from '../api/security-api';
import { User, Mic, Palette, LogOut, AtSign, Shield, ShieldAlert, Bell, Zap, Gem, CreditCard, Gift, Receipt, Search, Laptop, Users, Gamepad2, Link2, Pencil, SlidersHorizontal, Languages, Layers, Code2, Lock, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TwoPaneSettingsDialog, SettingsNavGroup } from '@/components/ui/two-pane-settings-dialog';
import { Input } from '@/components/ui/input';
import { CommunityAvatar } from '@/features/chat/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { useTranslation } from '@/core/i18n';
import type { SettingsSection, UserSettingsModalProps } from '../types';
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
} from './tabs';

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
  const { t, locale, setLocale } = useTranslation();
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
  const allGroups: SettingsNavGroup[] = useMemo(
    () => [
      {
        key: 'USER_SETTINGS',
        title: t('User Settings'),
        items: [
          {
            id: 'account',
            label: t('Account'),
            icon: <User className="w-4 h-4" />,
            badge:
              pendingFamilyCount > 0 ? (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-destructive-solid text-destructive-foreground">
                  {pendingFamilyCount}
                </span>
              ) : undefined,
            subItems: [
              { id: 'account-info', label: t('Account Info') },
              { id: 'account-security', label: t('Password & Security') },
              { id: 'account-status', label: t('Account Status') },
              ...(familyTabEnabled || activeSection === 'account-family' || pendingFamilyCount > 0
                ? [{ id: 'account-family', label: t('Family Center') }]
                : []),
            ],
          },
          {
            id: 'privacy',
            label: t('Data & Privacy'),
            icon: <Shield className="w-4 h-4" />,
            subItems: [
              { id: 'privacy-how-we-use', label: t('How Anticeil Uses My Data') },
              { id: 'privacy-profile', label: t('Profile Privacy') },
              { id: 'privacy-e2e', label: t('Voice End-to-end Encryption') },
            ],
          },
          {
            id: 'permissions',
            label: t('Messaging Permissions'),
            icon: <ShieldAlert className="w-4 h-4" />,
            subItems: [
              { id: 'permissions-content-filters', label: t('Content Filters') },
              { id: 'permissions-spam-filters', label: t('Spam Filters') },
              { id: 'permissions-direct-messages', label: t('Direct Messages') },
              { id: 'permissions-friend-requests', label: t('Friend Requests') },
              { id: 'permissions-connected-games', label: t('Connected Apps') },
            ],
          },
          {
            id: 'notifications',
            label: t('Notifications'),
            icon: <Bell className="w-4 h-4" />,
            subItems: [
              { id: 'notifications-overview', label: t('Overview') },
              { id: 'notifications-sounds', label: t('Sounds') },
              { id: 'notifications-badges', label: t('Badges') },
              { id: 'notifications-email', label: t('Email') },
              { id: 'notifications-advanced', label: t('Advanced') },
            ],
          },
        ],
      },
      {
        key: 'BILLING_SETTINGS',
        title: t('Billing Settings'),
        items: [
          {
            id: 'nitro',
            label: 'Nectar',
            icon: <Zap className="w-4 h-4 text-warning-text" />,
            badge: (
              <span className="text-[9px] font-black uppercase tracking-wider bg-linear-to-r from-tier-nectar to-tier-nectar-accent text-tier-nectar-foreground px-1.5 py-0.5 rounded-full shadow-xs">
                {t('DISCOUNT')}
              </span>
            ),
          },
          { id: 'boost', label: t('Colony Boost'), icon: <Gem className="w-4 h-4 text-info-text" /> },
          { id: 'subscriptions', label: t('Subscriptions'), icon: <CreditCard className="w-4 h-4" /> },
          {
            id: 'gifts',
            label: t('Gift Inventory'),
            icon: <Gift className="w-4 h-4" />,
            subItems: [
              { id: 'gift-redeem-codes', label: t('Redeem Codes') },
              { id: 'gift-gifting-badge', label: t('The Gifting Badge') },
              { id: 'gift-purchased', label: t('Gifts I Purchased') },
            ],
          },
          {
            id: 'billing',
            label: t('Billing'),
            icon: <Receipt className="w-4 h-4" />,
            subItems: [
              { id: 'billing-payment-methods', label: t('Payment Methods') },
              { id: 'billing-transaction-history', label: t('Transaction History') },
            ],
          },
        ],
      },
      {
        key: 'APP_SETTINGS',
        title: t('App Settings'),
        items: [
          {
            id: 'voice',
            label: t('Voice & Video'),
            icon: <Mic className="w-4 h-4" />,
            subItems: [
              { id: 'voice-voice', label: t('Voice') },
              { id: 'voice-camera', label: t('Camera') },
              { id: 'voice-streaming', label: t('Streaming') },
              { id: 'voice-sounds', label: t('Sounds') },
              { id: 'voice-soundboard', label: t('Soundboard') },
              { id: 'voice-advanced', label: t('Advanced') },
            ],
          },
          {
            id: 'appearance',
            label: t('Appearance'),
            icon: <Palette className="w-4 h-4" />,
            subItems: [
              { id: 'appearance-theme', label: t('Theme') },
              { id: 'appearance-app-icon', label: t('App Icon') },
              { id: 'appearance-messages', label: t('Messages') },
              { id: 'appearance-chat-box', label: t('Chat Box') },
              { id: 'appearance-search', label: t('Search') },
              { id: 'appearance-streamer-mode', label: t('Streamer Mode') },
            ],
          },
          {
            id: 'accessibility',
            label: t('Accessibility'),
            icon: <SlidersHorizontal className="w-4 h-4" />,
            subItems: [
              { id: 'accessibility-text-readability', label: t('Text Readability') },
              { id: 'accessibility-visual-density', label: t('Visual Density') },
              { id: 'accessibility-color-contrast', label: t('Color & Contrast') },
              { id: 'accessibility-reduced-motion', label: t('Reduced Motion') },
              { id: 'accessibility-audio-screen-reader', label: t('Audio & Screen Reader') },
            ],
          },
          {
            id: 'system',
            label: t('System'),
            icon: <Laptop className="w-4 h-4" />,
            subItems: [
              { id: 'system-general', label: t('General') },
              { id: 'system-custom-keybinds', label: t('Custom Keybinds') },
              { id: 'system-default-keybinds', label: t('Default Keybinds') },
              { id: 'system-helper', label: t('System Helper') },
              { id: 'system-advanced', label: t('Advanced') },
            ],
          },
          {
            id: 'language',
            label: t('Language & Time'),
            icon: <Languages className="w-4 h-4" />,
          },
        ],
      },
      {
        key: 'GAMES_APPS',
        title: t('Games & Apps'),
        items: [
          {
            id: 'registered_games',
            label: t('Registered App'),
            icon: <Gamepad2 className="w-4 h-4" />,
            subItems: [
              { id: 'registered-current-game', label: t('Current App') },
              { id: 'registered-added-games', label: t('Added Apps') },
            ],
          },
          {
            id: 'activity_privacy',
            label: t('Activity Privacy'),
            icon: <Users className="w-4 h-4" />,
            subItems: [
              { id: 'activity-what-i-share', label: t('What Activity I Share') },
              { id: 'activity-where-i-share', label: t('Where I Share Activity') },
              { id: 'activity-joining', label: t('Activity Joining') },
            ],
          },
          {
            id: 'overlay',
            label: t('App Overlay'),
            icon: <Layers className="w-4 h-4" />,
            subItems: [
              { id: 'overlay-overview', label: t('Overview') },
              { id: 'overlay-widgets', label: t('Widgets') },
              { id: 'overlay-voice-widget', label: t('Voice Widget') },
              { id: 'overlay-notifications', label: t('Notifications') },
            ],
          },
          {
            id: 'connected_apps',
            label: t('Connected Apps'),
            icon: <Link2 className="w-4 h-4" />,
            subItems: [
              { id: 'connected-connections', label: t('Konektor') },
              { id: 'connected-authorized-apps', label: t('Authorized Apps') },
            ],
          },
        ],
      },
      {
        key: 'DEVELOPER_SETTINGS',
        items: [
          {
            id: 'developer',
            label: t('Developer'),
            icon: <Code2 className="w-4 h-4" />,
          },
        ],
      },
    ],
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
        <div className="space-y-3 mb-2">
          {/* User Profile Card Header in Sidebar (Discord 1:1 Parity) */}
          {currentUser && (
            <div
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onOpenEditProfile?.();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenEditProfile?.();
                }
              }}
              className="flex items-center gap-3 px-1 py-1.5 rounded-lg hover:bg-sidebar-accent/50 cursor-pointer transition-colors group select-none"
            >
              <CommunityAvatar
                name={currentUserName}
                email={currentUser?.email}
                imageUrl={currentUser?.imageUrl}
                size={36}
                showStatus={false}
                className="shrink-0 rounded-full ring-1 ring-border/50"
              />
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-sm font-bold text-foreground truncate leading-tight">
                  <DisplayNameText name={currentUserName} userId={currentUser?.id} />
                </span>
                <div className="flex items-center gap-1 text-[11px] text-muted-foreground group-hover:text-foreground font-medium transition-colors mt-0.5">
                  <span className="group-hover:underline">{t('Edit Profiles')}</span>
                  <Pencil className="w-2.5 h-2.5 shrink-0 opacity-70 group-hover:opacity-100" />
                </div>
              </div>
            </div>
          )}

          {/* Discord-style Search Bar in Sidebar */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('Search')}
              className="h-8 pl-8 text-xs bg-sidebar-accent/50 border-sidebar-border text-foreground placeholder:text-muted-foreground rounded-lg focus-visible:ring-1 focus-visible:ring-primary"
            />
          </div>
        </div>
      }
      footerAction={
        currentUser ? (
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onLogout();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-destructive hover:bg-destructive/10 transition-colors cursor-pointer text-left"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('Log Out')}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('anticeil_open_auth_dialog'));
              } else if (onGoogleSignIn) {
                onGoogleSignIn();
              }
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer text-left"
          >
            <AtSign className="w-4 h-4" />
            <span>{t('Login')}</span>
          </button>
        )
      }
    >
      <div className="space-y-6 w-full">
        {!currentUser ? (
          <div className="flex flex-col items-center justify-center text-center py-20 px-4 space-y-4">
            <div className="size-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-xs">
              <Lock className="w-8 h-8 stroke-[1.8]" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h3 className="text-base font-bold text-foreground">
                {t('Masuk Diperlukan')}
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t('Fitur Pengaturan Pengguna hanya dapat diakses setelah Anda masuk ke Anticeil. Silakan masuk untuk mengelola profil, keamanan, dan preferensi akun Anda.')}
              </p>
            </div>
            <Button
              type="button"
              onClick={() => {
                onOpenChange(false);
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('anticeil_open_auth_dialog'));
                } else if (onGoogleSignIn) {
                  onGoogleSignIn();
                }
              }}
              className="h-9 px-5 text-xs font-semibold cursor-pointer gap-2"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t('Masuk ke Anticeil')}</span>
            </Button>
          </div>
        ) : (
          <React.Fragment key={draftResetVersion}>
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
