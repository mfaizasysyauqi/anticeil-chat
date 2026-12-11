import { useState, useEffect } from 'react';
import { StreamerModeSection } from '@/features/user-settings/presentation/components/tabs/appearance/streamer-mode-section';
import { ChatBoxAppearanceSection } from '@/features/user-settings/presentation/components/tabs/appearance/chat-box-appearance-section';
import { AppearanceThemeSection } from '@/features/user-settings/presentation/components/tabs/appearance/appearance-theme-section';
import { AppearanceAppIconSection } from '@/features/user-settings/presentation/components/tabs/appearance/appearance-app-icon-section';
import { AppearanceMessagesSection } from '@/features/user-settings/presentation/components/tabs/appearance/appearance-messages-section';
import { AppearanceSearchSection } from '@/features/user-settings/presentation/components/tabs/appearance/appearance-search-section';
import { userSettingsApi, AppearanceSettings, DEFAULT_USER_SETTINGS } from '@/features/user-settings/data/datasources/user-settings-api';
import {
  buildCustomGradient,
  getSavedColorTheme,
  getSavedCustomColorTheme,
} from '@/features/user-settings/utils/color-theme-definitions';

export interface AppearanceTabProps {
  theme: any;
  setTheme: (theme: any) => void;
  onNavigateSection?: (section: string) => void;
}

function loadInitialAppearance(): AppearanceSettings {
  try {
    const raw = localStorage.getItem('anticeil_user_settings');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.appearance) {
        return { ...DEFAULT_USER_SETTINGS.appearance, ...parsed.appearance };
      }
    }
  } catch {}
  return DEFAULT_USER_SETTINGS.appearance;
}

export function AppearanceTab({
  theme: _theme,
  setTheme,
  onNavigateSection,
}: AppearanceTabProps) {
  const [initial] = useState<AppearanceSettings>(loadInitialAppearance);

  // ==========================================
  // APPEARANCE STATES (Discord Parity)
  // ==========================================
  const [sameAsDeviceTheme, setSameAsDeviceTheme] = useState(initial.sameAsDeviceTheme ?? false);
  const [selectedDefaultTheme, setSelectedDefaultTheme] = useState<string>(initial.selectedDefaultTheme || 'navy');
  const [selectedColorTheme, setSelectedColorTheme] = useState<string>(() => {
    return getSavedColorTheme() || initial.selectedColorTheme || 'default_dark';
  });
  const [syncThemeDevices, setSyncThemeDevices] = useState(initial.syncThemeDevices ?? true);
  const [applyThemeToProfiles, setApplyThemeToProfiles] = useState(initial.applyThemeToProfiles ?? false);
  const [selectedAppIcon, setSelectedAppIcon] = useState<string>(() => {
    try {
      const stored = localStorage.getItem('anticeil_app_icon');
      if (stored) return stored;
    } catch {}
    if (initial.selectedAppIcon) {
      return initial.selectedAppIcon;
    }
    return 'default';
  });

  const [customThemeGradient, setCustomThemeGradient] = useState<string>(() =>
    buildCustomGradient(getSavedCustomColorTheme().colors),
  );

  const enterPagePreview = (mode: 'theme' | 'custom_theme' | 'icon', itemId: string) => {
    window.dispatchEvent(
      new CustomEvent('anticeil_enter_appearance_preview', {
        detail: {
          mode,
          itemId,
          savedAppIcon: selectedAppIcon,
        },
      }),
    );
    window.dispatchEvent(new CustomEvent('anticeil_close_user_settings'));
  };

  useEffect(() => {
    const handleColorThemeApplied = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      if (!detail.isPreview && detail.themeId) {
        setSelectedColorTheme(String(detail.themeId));
        setCustomThemeGradient(buildCustomGradient(getSavedCustomColorTheme().colors));
      }
    };
    const handleAppIconChanged = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      if (detail.icon) {
        setSelectedAppIcon(String(detail.icon));
      }
    };
    window.addEventListener('anticeil_color_theme_applied', handleColorThemeApplied);
    window.addEventListener('anticeil_app_icon_changed', handleAppIconChanged);
    return () => {
      window.removeEventListener('anticeil_color_theme_applied', handleColorThemeApplied);
      window.removeEventListener('anticeil_app_icon_changed', handleAppIconChanged);
    };
  }, []);

  // Messages appearance states
  const [showMediaFromLinks, setShowMediaFromLinks] = useState(initial.showMediaFromLinks ?? true);
  const [showMediaUploaded, setShowMediaUploaded] = useState(initial.showMediaUploaded ?? true);
  const [showEmbedsPreviews, setShowEmbedsPreviews] = useState(initial.showEmbedsPreviews ?? true);
  const [showEmojiReactions, setShowEmojiReactions] = useState(initial.showEmojiReactions ?? true);
  const [spoilerDisplay, setSpoilerDisplay] = useState<'click' | 'mod' | 'always'>(initial.spoilerDisplay || 'click');
  const [openThreadsSplitView, setOpenThreadsSplitView] = useState(initial.openThreadsSplitView ?? true);
  const [showUserAvatars, setShowUserAvatars] = useState(initial.showUserAvatars ?? true);
  const [showFavoritesServer, setShowFavoritesServer] = useState(initial.showFavoritesServer ?? false);

  // Chat Box states
  const [previewMarkdownAsType, setPreviewMarkdownAsType] = useState(initial.previewMarkdownAsType ?? true);
  const [convertEmoticonsToEmoji, setConvertEmoticonsToEmoji] = useState(initial.convertEmoticonsToEmoji ?? true);
  const [showStickersAutocomplete, setShowStickersAutocomplete] = useState(initial.showStickersAutocomplete ?? false);
  const [showGamesAutocomplete, setShowGamesAutocomplete] = useState(initial.showGamesAutocomplete ?? true);
  const [showSendMessageButton, setShowSendMessageButton] = useState(initial.showSendMessageButton ?? false);

  // Search scope state
  const [dmSearchScope, setDmSearchScope] = useState<'single' | 'all'>(initial.dmSearchScope || 'single');

  // Streamer Mode states
  const [streamerModeEnabled, setStreamerModeEnabled] = useState(initial.streamerModeEnabled ?? false);
  const [autoStreamerModeObs, setAutoStreamerModeObs] = useState(initial.autoStreamerModeObs ?? true);
  const [streamerHidePersonalInfo, setStreamerHidePersonalInfo] = useState(initial.streamerHidePersonalInfo ?? true);
  const [streamerHideInviteLinks, setStreamerHideInviteLinks] = useState(initial.streamerHideInviteLinks ?? true);
  const [streamerDisableSounds, setStreamerDisableSounds] = useState(initial.streamerDisableSounds ?? true);
  const [streamerDisableNotifications, setStreamerDisableNotifications] = useState(initial.streamerDisableNotifications ?? true);
  const [streamerHideWindowCapture, setStreamerHideWindowCapture] = useState(initial.streamerHideWindowCapture ?? false);

  useEffect(() => {
    userSettingsApi.getSettings().then((s) => {
      if (s?.appearance) {
        const app = s.appearance;
        if (app.sameAsDeviceTheme !== undefined) setSameAsDeviceTheme(app.sameAsDeviceTheme);
        if (app.selectedDefaultTheme) setSelectedDefaultTheme(app.selectedDefaultTheme);
        if (app.selectedColorTheme) setSelectedColorTheme(app.selectedColorTheme);
        if (app.syncThemeDevices !== undefined) setSyncThemeDevices(app.syncThemeDevices);
        if (app.applyThemeToProfiles !== undefined) setApplyThemeToProfiles(app.applyThemeToProfiles);
        if (app.selectedAppIcon) {
          setSelectedAppIcon(app.selectedAppIcon);
        }
        if (app.showMediaFromLinks !== undefined) setShowMediaFromLinks(app.showMediaFromLinks);
        if (app.showMediaUploaded !== undefined) setShowMediaUploaded(app.showMediaUploaded);
        if (app.showEmbedsPreviews !== undefined) setShowEmbedsPreviews(app.showEmbedsPreviews);
        if (app.showEmojiReactions !== undefined) setShowEmojiReactions(app.showEmojiReactions);
        if (app.spoilerDisplay) setSpoilerDisplay(app.spoilerDisplay);
        if (app.openThreadsSplitView !== undefined) setOpenThreadsSplitView(app.openThreadsSplitView);
        if (app.showUserAvatars !== undefined) setShowUserAvatars(app.showUserAvatars);
        if (app.showFavoritesServer !== undefined) setShowFavoritesServer(app.showFavoritesServer);
        if (app.previewMarkdownAsType !== undefined) setPreviewMarkdownAsType(app.previewMarkdownAsType);
        if (app.convertEmoticonsToEmoji !== undefined) setConvertEmoticonsToEmoji(app.convertEmoticonsToEmoji);
        if (app.showStickersAutocomplete !== undefined) setShowStickersAutocomplete(app.showStickersAutocomplete);
        if (app.showGamesAutocomplete !== undefined) setShowGamesAutocomplete(app.showGamesAutocomplete);
        if (app.showSendMessageButton !== undefined) setShowSendMessageButton(app.showSendMessageButton);
        if (app.dmSearchScope) setDmSearchScope(app.dmSearchScope);
        if (app.streamerModeEnabled !== undefined) setStreamerModeEnabled(app.streamerModeEnabled);
        if (app.autoStreamerModeObs !== undefined) setAutoStreamerModeObs(app.autoStreamerModeObs);
        if (app.streamerHidePersonalInfo !== undefined) setStreamerHidePersonalInfo(app.streamerHidePersonalInfo);
        if (app.streamerHideInviteLinks !== undefined) setStreamerHideInviteLinks(app.streamerHideInviteLinks);
        if (app.streamerDisableSounds !== undefined) setStreamerDisableSounds(app.streamerDisableSounds);
        if (app.streamerDisableNotifications !== undefined) setStreamerDisableNotifications(app.streamerDisableNotifications);
        if (app.streamerHideWindowCapture !== undefined) setStreamerHideWindowCapture(app.streamerHideWindowCapture);
      }
    });
  }, []);

  const persistAppearance = (partial: Partial<AppearanceSettings>) => {
    userSettingsApi.updateSettings({
      appearance: partial as any,
    });
  };

  return (
    <div className="space-y-8 divide-y divide-border/50">
      {/* SUB-SECTION 1: THEME */}
      <AppearanceThemeSection
        sameAsDeviceTheme={sameAsDeviceTheme}
        setSameAsDeviceTheme={setSameAsDeviceTheme}
        selectedDefaultTheme={selectedDefaultTheme}
        setSelectedDefaultTheme={setSelectedDefaultTheme}
        selectedColorTheme={selectedColorTheme}
        setSelectedColorTheme={setSelectedColorTheme}
        customThemeGradient={customThemeGradient}
        syncThemeDevices={syncThemeDevices}
        setSyncThemeDevices={setSyncThemeDevices}
        applyThemeToProfiles={applyThemeToProfiles}
        setApplyThemeToProfiles={setApplyThemeToProfiles}
        setTheme={setTheme}
        enterPagePreview={enterPagePreview}
        persistAppearance={persistAppearance}
        onNavigateSection={onNavigateSection}
      />

      {/* SUB-SECTION 2: APP ICON */}
      <AppearanceAppIconSection
        selectedAppIcon={selectedAppIcon}
        setSelectedAppIcon={setSelectedAppIcon}
        enterPagePreview={enterPagePreview}
        persistAppearance={persistAppearance}
        onNavigateSection={onNavigateSection}
      />

      {/* SUB-SECTION 3: MESSAGES */}
      <AppearanceMessagesSection
        showMediaFromLinks={showMediaFromLinks}
        setShowMediaFromLinks={setShowMediaFromLinks}
        showMediaUploaded={showMediaUploaded}
        setShowMediaUploaded={setShowMediaUploaded}
        showEmbedsPreviews={showEmbedsPreviews}
        setShowEmbedsPreviews={setShowEmbedsPreviews}
        showEmojiReactions={showEmojiReactions}
        setShowEmojiReactions={setShowEmojiReactions}
        spoilerDisplay={spoilerDisplay}
        setSpoilerDisplay={setSpoilerDisplay}
        openThreadsSplitView={openThreadsSplitView}
        setOpenThreadsSplitView={setOpenThreadsSplitView}
        showUserAvatars={showUserAvatars}
        setShowUserAvatars={setShowUserAvatars}
        showFavoritesServer={showFavoritesServer}
        setShowFavoritesServer={setShowFavoritesServer}
        persistAppearance={persistAppearance}
        onNavigateSection={onNavigateSection}
      />

      {/* SUB-SECTION 4: CHAT BOX */}
      <ChatBoxAppearanceSection
        previewMarkdownAsType={previewMarkdownAsType}
        setPreviewMarkdownAsType={(v) => { setPreviewMarkdownAsType(v); persistAppearance({ previewMarkdownAsType: v }); }}
        convertEmoticonsToEmoji={convertEmoticonsToEmoji}
        setConvertEmoticonsToEmoji={(v) => { setConvertEmoticonsToEmoji(v); persistAppearance({ convertEmoticonsToEmoji: v }); }}
        showStickersAutocomplete={showStickersAutocomplete}
        setShowStickersAutocomplete={(v) => { setShowStickersAutocomplete(v); persistAppearance({ showStickersAutocomplete: v }); }}
        showGamesAutocomplete={showGamesAutocomplete}
        setShowGamesAutocomplete={(v) => { setShowGamesAutocomplete(v); persistAppearance({ showGamesAutocomplete: v }); }}
        showSendMessageButton={showSendMessageButton}
        setShowSendMessageButton={(v) => { setShowSendMessageButton(v); persistAppearance({ showSendMessageButton: v }); }}
      />

      {/* SUB-SECTION 5: SEARCH */}
      <AppearanceSearchSection
        dmSearchScope={dmSearchScope}
        setDmSearchScope={setDmSearchScope}
        persistAppearance={persistAppearance}
      />

      {/* SUB-SECTION 6: STREAMER MODE */}
      <StreamerModeSection
        streamerModeEnabled={streamerModeEnabled}
        setStreamerModeEnabled={(v) => { setStreamerModeEnabled(v); persistAppearance({ streamerModeEnabled: v }); }}
        autoStreamerModeObs={autoStreamerModeObs}
        setAutoStreamerModeObs={(v) => { setAutoStreamerModeObs(v); persistAppearance({ autoStreamerModeObs: v }); }}
        streamerHidePersonalInfo={streamerHidePersonalInfo}
        setStreamerHidePersonalInfo={(v) => { setStreamerHidePersonalInfo(v); persistAppearance({ streamerHidePersonalInfo: v }); }}
        streamerHideInviteLinks={streamerHideInviteLinks}
        setStreamerHideInviteLinks={(v) => { setStreamerHideInviteLinks(v); persistAppearance({ streamerHideInviteLinks: v }); }}
        streamerDisableSounds={streamerDisableSounds}
        setStreamerDisableSounds={(v) => { setStreamerDisableSounds(v); persistAppearance({ streamerDisableSounds: v }); }}
        streamerDisableNotifications={streamerDisableNotifications}
        setStreamerDisableNotifications={(v) => { setStreamerDisableNotifications(v); persistAppearance({ streamerDisableNotifications: v }); }}
        streamerHideWindowCapture={streamerHideWindowCapture}
        setStreamerHideWindowCapture={(v) => { setStreamerHideWindowCapture(v); persistAppearance({ streamerHideWindowCapture: v }); }}
      />
    </div>
  );
}
