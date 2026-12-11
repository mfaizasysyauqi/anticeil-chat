import React, { useState, useEffect } from 'react';
import { cn } from '@/shared/utils/index';
import { LAYOUT_DIALOG_SPACING } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { playPreviewSound } from '@/features/user-settings/utils/sound-preview';
import { AccessibilityPreview } from '@/features/user-settings/presentation/components/tabs/accessibility/accessibility-preview';
import { AccessibilityReducedMotion } from '@/features/user-settings/presentation/components/tabs/accessibility/accessibility-reduced-motion';
import { AccessibilityTextReadabilitySection } from '@/features/user-settings/presentation/components/tabs/accessibility/accessibility-text-readability-section';
import { AccessibilityVisualDensitySection } from '@/features/user-settings/presentation/components/tabs/accessibility/accessibility-visual-density-section';
import { AccessibilityColorContrastSection } from '@/features/user-settings/presentation/components/tabs/accessibility/accessibility-color-contrast-section';
import { AccessibilityAudioSection } from '@/features/user-settings/presentation/components/tabs/accessibility/accessibility-audio-section';
import { userSettingsApi, AccessibilitySettings, DEFAULT_ACCESSIBILITY_SETTINGS } from '@/features/user-settings/data/datasources/user-settings-api';

export interface AccessibilityTabProps {
  theme?: any;
  onNavigateSection?: (section: string) => void;
  currentUser?: any;
  currentUserName?: string;
}

function loadInitialAccessibility(): AccessibilitySettings {
  try {
    const raw = localStorage.getItem('anticeil_user_settings');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.accessibility) {
        return { ...DEFAULT_ACCESSIBILITY_SETTINGS, ...parsed.accessibility };
      }
    }
  } catch {}
  return DEFAULT_ACCESSIBILITY_SETTINGS;
}

export function AccessibilityTab({
  theme: _theme,
  onNavigateSection,
  currentUser,
  currentUserName,
}: AccessibilityTabProps) {
  const { t } = useTranslation();
  const [initial] = useState<AccessibilitySettings>(loadInitialAccessibility);

  const [showUserAvatars, setShowUserAvatars] = useState(initial.showUserAvatars);
  // ==========================================
  // ACCESSIBILITY STATES (Discord Parity)
  // ==========================================
  // Text Readability
  const [chatFontSize, setChatFontSize] = useState<number>(initial.chatFontSize);
  const [alwaysUnderlineLinks, setAlwaysUnderlineLinks] = useState(initial.alwaysUnderlineLinks);
  const [displayNameStyles, setDisplayNameStyles] = useState(initial.displayNameStyles);

  // Visual Density
  const [uiDensity, setUiDensity] = useState<'compact' | 'default' | 'spacious'>(initial.uiDensity);
  const [chatMessageDisplay, setChatMessageDisplay] = useState<'default' | 'compact'>(initial.chatMessageDisplay);
  const [spaceMessageGroups, setSpaceMessageGroups] = useState<number>(initial.spaceMessageGroups);
  const [zoomLevel, setZoomLevel] = useState<number>(initial.zoomLevel);

  // Color & Contrast
  const [saturationLevel, setSaturationLevel] = useState<number>(initial.saturationLevel);
  const [applySaturationCustomColors, setApplySaturationCustomColors] = useState(initial.applySaturationCustomColors);
  const [enableHighContrast, setEnableHighContrast] = useState(initial.enableHighContrast);
  const [syncContrastSettings, setSyncContrastSettings] = useState(initial.syncContrastSettings);
  const [roleColorsDisplay, setRoleColorsDisplay] = useState<'names' | 'dot' | 'none'>(initial.roleColorsDisplay);
  const [officialMessagesStyle, setOfficialMessagesStyle] = useState<'default' | 'contrast' | 'plain'>(initial.officialMessagesStyle);
  const [showOnOffIndicators, setShowOnOffIndicators] = useState(initial.showOnOffIndicators);

  // Reduced Motion
  const [enableReducedMotion, setEnableReducedMotion] = useState(initial.enableReducedMotion);
  const [syncReducedMotionComputer, setSyncReducedMotionComputer] = useState(initial.syncReducedMotionComputer);
  const [notificationDuration, setNotificationDuration] = useState<number>(initial.notificationDuration);
  const [playGifsFocused, setPlayGifsFocused] = useState(initial.playGifsFocused);
  const [playAnimatedEmoji, setPlayAnimatedEmoji] = useState(initial.playAnimatedEmoji);
  const [stickerAnimationMode, setStickerAnimationMode] = useState<'always' | 'interaction' | 'never'>(initial.stickerAnimationMode);

  useEffect(() => {
    userSettingsApi.getSettings().then((s) => {
      if (s?.accessibility) {
        const a = s.accessibility;
        if (a.showUserAvatars !== undefined) setShowUserAvatars(a.showUserAvatars);
        if (a.chatFontSize !== undefined) setChatFontSize(a.chatFontSize);
        if (a.alwaysUnderlineLinks !== undefined) setAlwaysUnderlineLinks(a.alwaysUnderlineLinks);
        if (a.displayNameStyles !== undefined) setDisplayNameStyles(a.displayNameStyles);
        if (a.uiDensity) setUiDensity(a.uiDensity);
        if (a.chatMessageDisplay) setChatMessageDisplay(a.chatMessageDisplay);
        if (a.spaceMessageGroups !== undefined) setSpaceMessageGroups(a.spaceMessageGroups);
        if (a.zoomLevel !== undefined) setZoomLevel(a.zoomLevel);
        if (a.saturationLevel !== undefined) setSaturationLevel(a.saturationLevel);
        if (a.applySaturationCustomColors !== undefined) setApplySaturationCustomColors(a.applySaturationCustomColors);
        if (a.enableHighContrast !== undefined) setEnableHighContrast(a.enableHighContrast);
        if (a.syncContrastSettings !== undefined) setSyncContrastSettings(a.syncContrastSettings);
        if (a.roleColorsDisplay) setRoleColorsDisplay(a.roleColorsDisplay);
        if (a.officialMessagesStyle) setOfficialMessagesStyle(a.officialMessagesStyle);
        if (a.showOnOffIndicators !== undefined) setShowOnOffIndicators(a.showOnOffIndicators);
        if (a.enableReducedMotion !== undefined) setEnableReducedMotion(a.enableReducedMotion);
        if (a.syncReducedMotionComputer !== undefined) setSyncReducedMotionComputer(a.syncReducedMotionComputer);
        if (a.notificationDuration !== undefined) setNotificationDuration(a.notificationDuration);
        if (a.playGifsFocused !== undefined) setPlayGifsFocused(a.playGifsFocused);
        if (a.playAnimatedEmoji !== undefined) setPlayAnimatedEmoji(a.playAnimatedEmoji);
        if (a.stickerAnimationMode) setStickerAnimationMode(a.stickerAnimationMode);
        if (a.ttsRate !== undefined) setTtsRate(a.ttsRate);
        if (a.showImageDescriptions !== undefined) setShowImageDescriptions(a.showImageDescriptions);
        if (a.useLegacyChatInput !== undefined) setUseLegacyChatInput(a.useLegacyChatInput);
      }
    });
  }, []);

  const sliderPersistTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistAccessibility = (partial: Partial<AccessibilitySettings>) => {
    userSettingsApi.updateSettings({
      accessibility: partial as any,
    });
  };
  const persistAccessibilityDebounced = (partial: Partial<AccessibilitySettings>) => {
    if (sliderPersistTimerRef.current) clearTimeout(sliderPersistTimerRef.current);
    sliderPersistTimerRef.current = setTimeout(() => {
      persistAccessibility(partial);
    }, 250);
  };

  // Audio & Screen Reader
  const [ttsRate, setTtsRate] = useState<number>(initial.ttsRate ?? 1.0);
  const [showImageDescriptions, setShowImageDescriptions] = useState(initial.showImageDescriptions ?? false);
  const [useLegacyChatInput, setUseLegacyChatInput] = useState(initial.useLegacyChatInput ?? false);

  const previewTtsSpeech = () => {
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const text = 'This is a preview of the text to speech rate in Anticeil.';
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = ttsRate;
        window.speechSynthesis.speak(utterance);
        toast.success(t('Memutar preview Text-to-Speech'));
      } else {
        playPreviewSound('message');
      }
    } catch {
      toast.info(t('Preview Text-to-Speech'));
    }
  };

  // ==========================================

  return (
    <div className="space-y-8 divide-y divide-border/50">
      {/* Top Sticky Interactive Live Chat Message Preview Box */}
      <div
        className={cn(
          'sticky top-0 z-20 bg-background pt-0 pb-2.5 border-b border-border/70 shadow-xs',
          LAYOUT_DIALOG_SPACING.PANE_NEGATIVE_HORIZONTAL,
          LAYOUT_DIALOG_SPACING.PANE_HORIZONTAL,
        )}
      >
        <AccessibilityPreview
          enableHighContrast={enableHighContrast}
          saturationLevel={saturationLevel}
          chatFontSize={chatFontSize}
          chatMessageDisplay={chatMessageDisplay}
          spaceMessageGroups={spaceMessageGroups}
          showUserAvatars={showUserAvatars}
          roleColorsDisplay={roleColorsDisplay}
          alwaysUnderlineLinks={alwaysUnderlineLinks}
          currentUser={currentUser}
          currentUserName={currentUserName}
        />
      </div>

      <AccessibilityTextReadabilitySection
        chatFontSize={chatFontSize}
        setChatFontSize={setChatFontSize}
        alwaysUnderlineLinks={alwaysUnderlineLinks}
        setAlwaysUnderlineLinks={setAlwaysUnderlineLinks}
        displayNameStyles={displayNameStyles}
        setDisplayNameStyles={setDisplayNameStyles}
        persistAccessibility={persistAccessibility}
        persistAccessibilityDebounced={persistAccessibilityDebounced}
      />

      <AccessibilityVisualDensitySection
        uiDensity={uiDensity}
        setUiDensity={setUiDensity}
        chatMessageDisplay={chatMessageDisplay}
        setChatMessageDisplay={setChatMessageDisplay}
        spaceMessageGroups={spaceMessageGroups}
        setSpaceMessageGroups={setSpaceMessageGroups}
        zoomLevel={zoomLevel}
        setZoomLevel={setZoomLevel}
        persistAccessibility={persistAccessibility}
        persistAccessibilityDebounced={persistAccessibilityDebounced}
      />

      <AccessibilityColorContrastSection
        saturationLevel={saturationLevel}
        setSaturationLevel={setSaturationLevel}
        applySaturationCustomColors={applySaturationCustomColors}
        setApplySaturationCustomColors={setApplySaturationCustomColors}
        enableHighContrast={enableHighContrast}
        setEnableHighContrast={setEnableHighContrast}
        syncContrastSettings={syncContrastSettings}
        setSyncContrastSettings={setSyncContrastSettings}
        roleColorsDisplay={roleColorsDisplay}
        setRoleColorsDisplay={setRoleColorsDisplay}
        officialMessagesStyle={officialMessagesStyle}
        setOfficialMessagesStyle={setOfficialMessagesStyle}
        showOnOffIndicators={showOnOffIndicators}
        setShowOnOffIndicators={setShowOnOffIndicators}
        onNavigateSection={onNavigateSection}
        persistAccessibility={persistAccessibility}
        persistAccessibilityDebounced={persistAccessibilityDebounced}
      />

      <AccessibilityReducedMotion
        enableReducedMotion={enableReducedMotion}
        setEnableReducedMotion={(val) => {
          setEnableReducedMotion(val);
          persistAccessibility({ enableReducedMotion: val });
        }}
        syncReducedMotionComputer={syncReducedMotionComputer}
        setSyncReducedMotionComputer={(val) => {
          setSyncReducedMotionComputer(val);
          persistAccessibility({ syncReducedMotionComputer: val });
        }}
        notificationDuration={notificationDuration}
        setNotificationDuration={(val) => {
          setNotificationDuration(val);
          persistAccessibility({ notificationDuration: val });
        }}
        playGifsFocused={playGifsFocused}
        setPlayGifsFocused={(val) => {
          setPlayGifsFocused(val);
          persistAccessibility({ playGifsFocused: val });
        }}
        playAnimatedEmoji={playAnimatedEmoji}
        setPlayAnimatedEmoji={(val) => {
          setPlayAnimatedEmoji(val);
          persistAccessibility({ playAnimatedEmoji: val });
        }}
        stickerAnimationMode={stickerAnimationMode}
        setStickerAnimationMode={(val) => {
          setStickerAnimationMode(val);
          persistAccessibility({ stickerAnimationMode: val });
        }}
      />

      <AccessibilityAudioSection
        ttsRate={ttsRate}
        setTtsRate={setTtsRate}
        previewTtsSpeech={previewTtsSpeech}
        showImageDescriptions={showImageDescriptions}
        setShowImageDescriptions={setShowImageDescriptions}
        useLegacyChatInput={useLegacyChatInput}
        setUseLegacyChatInput={setUseLegacyChatInput}
        persistAccessibility={persistAccessibility}
        persistAccessibilityDebounced={persistAccessibilityDebounced}
      />
    </div>
  );
}
