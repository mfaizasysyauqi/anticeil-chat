import React, { useState, useEffect } from 'react';
import {
  SlidersHorizontal, Check, Info, ChevronDown, ChevronRight, Palette, Play
} from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { FormDropdown } from '@/components/ui/form-dropdown';
import { cn } from '@/lib/utils';
import { LAYOUT_DIALOG_SPACING } from '@/lib/layout-constants';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { playPreviewSound } from '../../utils/sound-preview';
import { AccessibilityPreview } from './accessibility/accessibility-preview';
import { AccessibilityReducedMotion } from './accessibility/accessibility-reduced-motion';
import { userSettingsApi, AccessibilitySettings, DEFAULT_ACCESSIBILITY_SETTINGS } from '../../api/user-settings-api';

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
  theme,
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

            {/* SUB-SECTION 1: TEXT READABILITY */}
            <div id="accessibility-text-readability" className="scroll-mt-[230px] space-y-6 pt-6">
              <div>
                <h2 className="text-xl font-bold text-foreground">{t('Text Readability')}</h2>
              </div>

              {/* Text size in chat slider */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-foreground">{t('Text size in chat')}</span>
                  <span className="text-[11px] text-success-text font-mono font-bold">{chatFontSize}px</span>
                </div>
                <div className="text-[11px] text-muted-foreground">{t('Adjust the size of the chat font.')}</div>
                <div className="pt-2">
                  <input
                    type="range"
                    min="12"
                    max="24"
                    step="1"
                    value={chatFontSize}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setChatFontSize(val);
                      persistAccessibilityDebounced({ chatFontSize: val });
                    }}
                    className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground font-mono mt-1">
                    <span>12px</span>
                    <span>14px</span>
                    <span>15px</span>
                    <span className="text-success-text font-bold">16px</span>
                    <span>18px</span>
                    <span>20px</span>
                    <span>24px</span>
                  </div>
                </div>
              </div>

              {/* Always underline links */}
              <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
                <div>
                  <div className="text-xs font-bold text-foreground">{t('Always underline links')}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {t('Make links stand out more.')}
                  </div>
                </div>
                <Switch
                  checked={alwaysUnderlineLinks}
                  onCheckedChange={(val) => {
                    setAlwaysUnderlineLinks(val);
                    persistAccessibility({ alwaysUnderlineLinks: val });
                  }}
                />
              </div>

              {/* Display Name Styles */}
              <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
                <div>
                  <div className="text-xs font-bold text-foreground">{t('Display Name Styles')}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {t('Enable display name styles — including font, effect, and color — across Anticeil.')}
                  </div>
                </div>
                <Switch
                  checked={displayNameStyles}
                  onCheckedChange={(val) => {
                    setDisplayNameStyles(val);
                    persistAccessibility({ displayNameStyles: val });
                  }}
                />
              </div>
            </div>

            {/* SUB-SECTION 2: VISUAL DENSITY */}
            <div id="accessibility-visual-density" className="scroll-mt-[230px] space-y-6 pt-6">
              <div>
                <h2 className="text-xl font-bold text-foreground">{t('Visual Density')}</h2>
              </div>

              {/* UI Density */}
              <div className="space-y-3">
                <div>
                  <div className="text-xs font-bold text-foreground">{t('UI Density')}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {t('Adjust the space between colony, channel, and member lists.')}
                  </div>
                </div>
                <div className="space-y-2">
                  {[
                    { id: 'compact', title: t('Compact') },
                    { id: 'default', title: t('Default') },
                    { id: 'spacious', title: t('Spacious') },
                  ].map((d) => {
                    const isSelected = uiDensity === d.id;
                    return (
                      <div
                        key={d.id}
                        onClick={() => {
                          setUiDensity(d.id as any);
                          persistAccessibility({ uiDensity: d.id as any });
                        }}
                        className={cn(
                          'flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer',
                          isSelected
                            ? 'bg-primary/5 border-primary'
                            : 'bg-card border-border/70 hover:bg-muted/30',
                        )}
                      >
                        <div
                          className={cn(
                            'size-4 rounded-full border-2 flex items-center justify-center transition-all',
                            isSelected ? 'border-primary' : 'border-muted-foreground/50',
                          )}
                        >
                          {isSelected && <div className="size-2 rounded-full bg-primary" />}
                        </div>
                        <span className="text-xs font-semibold text-foreground">{d.title}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Chat Message Display */}
              <div className="space-y-3 pt-2">
                <div>
                  <div className="text-xs font-bold text-foreground">{t('Chat Message Display')}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {t('Change the appearance of chat messages.')}
                  </div>
                </div>
                <div className="space-y-2">
                  {[
                    { id: 'default', title: t('Default'), desc: t('Beautiful, spacious, and shows user avatars') },
                    { id: 'compact', title: t('Compact'), desc: t('Fits more messages on screen at once, hides avatars') },
                  ].map((m) => {
                    const isSelected = chatMessageDisplay === m.id;
                    return (
                      <div
                        key={m.id}
                        onClick={() => {
                          setChatMessageDisplay(m.id as any);
                          persistAccessibility({ chatMessageDisplay: m.id as any });
                        }}
                        className={cn(
                          'flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer',
                          isSelected
                            ? 'bg-primary/5 border-primary'
                            : 'bg-card border-border/70 hover:bg-muted/30',
                        )}
                      >
                        <div className="mt-0.5 shrink-0">
                          <div
                            className={cn(
                              'size-4 rounded-full border-2 flex items-center justify-center transition-all',
                              isSelected ? 'border-primary' : 'border-muted-foreground/50',
                            )}
                          >
                            {isSelected && <div className="size-2 rounded-full bg-primary" />}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs font-bold text-foreground">{m.title}</div>
                          <div className="text-[11px] text-muted-foreground mt-0.5">{m.desc}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Space Between Message Groups */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-foreground">{t('Space Between Message Groups')}</span>
                  <span className="text-[11px] text-success-text font-mono font-bold">{spaceMessageGroups}px</span>
                </div>
                <div className="text-[11px] text-muted-foreground">{t('Adjust the spacing between message groups.')}</div>
                <div className="pt-2">
                  <input
                    type="range"
                    min="0"
                    max="24"
                    step="4"
                    value={spaceMessageGroups}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setSpaceMessageGroups(val);
                      persistAccessibilityDebounced({ spaceMessageGroups: val });
                    }}
                    className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground font-mono mt-1">
                    <span>0px</span>
                    <span>4px</span>
                    <span>8px</span>
                    <span className="text-success-text font-bold">16px</span>
                    <span>24px</span>
                  </div>
                </div>
              </div>

              {/* Zoom Level */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-foreground">{t('Zoom level')}</span>
                  <span className="text-[11px] text-success-text font-mono font-bold">{zoomLevel}%</span>
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('Adjust the size of the interface. You can also change this with ctrl +/-.')}
                </div>
                <div className="pt-2">
                  <input
                    type="range"
                    min="50"
                    max="200"
                    step="5"
                    value={zoomLevel}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setZoomLevel(val);
                      persistAccessibilityDebounced({ zoomLevel: val });
                    }}
                    className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground font-mono mt-1">
                    <span>50</span>
                    <span>67</span>
                    <span>75</span>
                    <span>80</span>
                    <span>90</span>
                    <span className="text-success-text font-bold">100</span>
                    <span>110</span>
                    <span>125</span>
                    <span>150</span>
                    <span>175</span>
                    <span>200</span>
                  </div>
                </div>
              </div>
            </div>

            {/* SUB-SECTION 3: COLOR & CONTRAST */}
            <div id="accessibility-color-contrast" className="scroll-mt-[230px] space-y-6 pt-6">
              <div>
                <h2 className="text-xl font-bold text-foreground">{t('Color & Contrast')}</h2>
              </div>

              {/* Saturation */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-foreground">{t('Saturation')}</span>
                  <span className="text-[11px] text-success-text font-mono font-bold">{saturationLevel}%</span>
                </div>
                <div className="text-[11px] text-muted-foreground leading-relaxed">
                  {t(
                    'Reduce the saturation of colors within the app, for those with color sensitivities. This does not affect the saturation of images, videos, role colors or other user content.',
                  )}
                </div>
                <div className="pt-2">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="10"
                    value={saturationLevel}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setSaturationLevel(val);
                      persistAccessibilityDebounced({ saturationLevel: val });
                    }}
                    className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground font-mono mt-1">
                    <span>0%</span>
                    <span>20%</span>
                    <span>40%</span>
                    <span>60%</span>
                    <span>80%</span>
                    <span className="text-success-text font-bold">100%</span>
                  </div>
                </div>
              </div>

              {/* Switches */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between py-2 border-b border-border/50">
                  <div>
                    <div className="text-xs font-bold text-foreground">{t('Apply saturation setting to custom colors')}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {t('Apply the above setting to custom color choices, like role colors.')}
                    </div>
                  </div>
                  <Switch
                    checked={applySaturationCustomColors}
                    onCheckedChange={(val) => {
                      setApplySaturationCustomColors(val);
                      persistAccessibility({ applySaturationCustomColors: val });
                    }}
                  />
                </div>

                <div className="flex items-center justify-between py-2 border-b border-border/50">
                  <div>
                    <div className="text-xs font-bold text-foreground">{t('Enable High Contrast Mode')}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {t('Enhance visibility with bold colors and sharp contrast.')}
                    </div>
                  </div>
                  <Switch
                    checked={enableHighContrast}
                    onCheckedChange={(val) => {
                      setEnableHighContrast(val);
                      persistAccessibility({ enableHighContrast: val });
                    }}
                  />
                </div>

                <div className="flex items-center justify-between py-2 border-b border-border/50">
                  <div>
                    <div className="text-xs font-bold text-foreground">{t('Sync contrast settings')}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {t("This allows Anticeil to use your computer's contrast theme. Learn more about contrast settings.")}
                    </div>
                  </div>
                  <Switch
                    checked={syncContrastSettings}
                    onCheckedChange={(val) => {
                      setSyncContrastSettings(val);
                      persistAccessibility({ syncContrastSettings: val });
                    }}
                  />
                </div>
              </div>

              {/* Role Colors Dropdown */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2 border-b border-border/50">
                <div className="flex-1">
                  <div className="text-xs font-bold text-foreground">{t('Role Colors')}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {t('Choose how you would like role colors to be displayed.')}
                  </div>
                </div>
                <div className="w-full sm:w-56 shrink-0">
                  <FormDropdown
                    size="sm"
                    value={roleColorsDisplay}
                    onChange={(val) => {
                      setRoleColorsDisplay(val as any);
                      persistAccessibility({ roleColorsDisplay: val as any });
                    }}
                    options={[
                      { value: 'names', label: t('In names') },
                      { value: 'dot', label: t('As dot next to names') },
                      { value: 'none', label: t('None') },
                    ]}
                  />
                </div>
              </div>

              {/* Official Messages Dropdown */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2 border-b border-border/50">
                <div className="flex-1">
                  <div className="text-xs font-bold text-foreground">{t('Official Messages')}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {t('Choose how official developer messages look on verified colonies that support it.')}
                  </div>
                </div>
                <div className="w-full sm:w-56 shrink-0">
                  <FormDropdown
                    size="sm"
                    value={officialMessagesStyle}
                    onChange={(val) => {
                      setOfficialMessagesStyle(val as any);
                      persistAccessibility({ officialMessagesStyle: val as any });
                    }}
                    options={[
                      { value: 'default', label: t('Default') },
                      { value: 'contrast', label: t('High Contrast') },
                      { value: 'plain', label: t('Plain') },
                    ]}
                  />
                </div>
              </div>

              {/* Show on/off indicators */}
              <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
                <div>
                  <div className="text-xs font-bold text-foreground">{t('Show on/off indicators')}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {t('On forms, menus and settings, on/off toggles will have icons.')}
                  </div>
                </div>
                <Switch
                  checked={showOnOffIndicators}
                  onCheckedChange={(val) => {
                    setShowOnOffIndicators(val);
                    persistAccessibility({ showOnOffIndicators: val });
                  }}
                />
              </div>

              {/* Related Settings card */}
              <div className="space-y-2 pt-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {t('Related Settings')}
                </div>
                <div
                  onClick={() => {
                    onNavigateSection?.('appearance');
                    setTimeout(() => {
                      document.getElementById('appearance-theme')?.scrollIntoView({ behavior: 'smooth' });
                    }, 80);
                  }}
                  className="flex items-center justify-between p-3.5 rounded-xl border border-border/70 bg-card hover:bg-muted/40 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                      <Palette className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                        {t('Appearance')}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {t('Change your app theme')}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                </div>
              </div>
            </div>

            {/* SUB-SECTION 4: REDUCED MOTION */}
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

            {/* SUB-SECTION 5: AUDIO & SCREEN READER */}
            <div id="accessibility-audio-screen-reader" className="scroll-mt-[230px] space-y-6 pt-6">
              <div>
                <h2 className="text-xl font-bold text-foreground">{t('Audio & Screen Reader')}</h2>
              </div>

              {/* Text-to-Speech rate slider */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-foreground">{t('Text-to-Speech rate')}</span>
                  <span className="text-[11px] text-success-text font-mono font-bold">x{ttsRate.toFixed(1)}</span>
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('Control the speed at which text is read aloud when using Speak Message or other text to speech features.')}
                </div>
                <div className="pt-2">
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    value={ttsRate}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setTtsRate(val);
                      persistAccessibilityDebounced({ ttsRate: val });
                    }}
                    className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground font-mono mt-1">
                    <span>{t('Slower')}</span>
                    <span className="text-success-text font-bold">x1.0</span>
                    <span>{t('Faster')}</span>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={previewTtsSpeech}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold px-4 h-8 rounded-md flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{t('Preview')}</span>
                </Button>
              </div>

              {/* Image descriptions & legacy chat input */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between py-2 border-b border-border/50">
                  <div>
                    <div className="text-xs font-semibold text-foreground">{t('Show image descriptions')}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {t('Image descriptions are used to describe images for screen readers.')}
                    </div>
                  </div>
                  <Switch
                    checked={showImageDescriptions}
                    onCheckedChange={(val) => {
                      setShowImageDescriptions(val);
                      persistAccessibility({ showImageDescriptions: val });
                    }}
                  />
                </div>

                <div className="flex items-center justify-between py-2 border-b border-border/50">
                  <div>
                    <div className="text-xs font-semibold text-foreground">{t('Use the legacy chat input')}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {t('Disables most chat features but may work better with screen readers.')}
                    </div>
                  </div>
                  <Switch
                    checked={useLegacyChatInput}
                    onCheckedChange={(val) => {
                      setUseLegacyChatInput(val);
                      persistAccessibility({ useLegacyChatInput: val });
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
  );
}
