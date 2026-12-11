import { useState, useEffect } from 'react';
import { Zap } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { resolveCssVarHex } from '@/shared/utils/color';
import { gamesAppsApi, type LiveActivityPresence, type UserConnectionItem } from '@/features/user-settings/data/datasources/games-apps-api';
import {
  parseDisplayNameStyle,
  getDisplayNameInlineStyles,
} from '@/features/profile/data/display-name-styles';
import { PreviewNectarControls } from '@/features/profile/presentation/components/preview-nectar-controls';
import { PreviewNectarProfileCard } from '@/features/profile/presentation/components/preview-nectar-profile-card';

export interface PreviewNectarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUserName: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  bannerColor?: string;
  themePrimary?: string;
  themeAccent?: string;
  displayNameStyle?: string;
  avatarDecoration?: string;
  bioText?: string;
  onOpenChangeNameStyle: () => void;
  onOpenSelectBanner: () => void;
  onOpenSelectAvatar: () => void;
  onOpenThemeColorPicker: (type: 'primary' | 'accent') => void;
  onOpenUpgradePlan: () => void;
  onRandomizeAll?: () => void;
}

export function PreviewNectarDialog({
  open,
  onOpenChange,
  currentUserName,
  avatarUrl,
  bannerUrl,
  bannerColor = resolveCssVarHex('--profile-default-banner', '#5c4d44'),
  themePrimary = resolveCssVarHex('--accent-indigo', '#3b37af'),
  themeAccent = resolveCssVarHex('--destructive-solid', '#ad3e3a'),
  displayNameStyle = 'default',
  avatarDecoration = 'none',
  bioText,
  onOpenChangeNameStyle,
  onOpenSelectBanner,
  onOpenSelectAvatar,
  onOpenThemeColorPicker,
  onOpenUpgradePlan,
  onRandomizeAll,
}: PreviewNectarDialogProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'board' | 'activity' | 'wishlist'>('board');
  const [liveActivity, setLiveActivity] = useState<LiveActivityPresence | null>(null);
  const [connections, setConnections] = useState<UserConnectionItem[]>([]);

  useEffect(() => {
    if (!open) return;
    gamesAppsApi.getActiveActivity().then(setLiveActivity).catch(() => {});
    gamesAppsApi.getUserConnections().then(setConnections).catch(() => {});
  }, [open]);

  const styleConfig = parseDisplayNameStyle(displayNameStyle);
  const inlineStyles = getDisplayNameInlineStyles(styleConfig);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-backdrop backdrop-blur-xs p-4 animate-in fade-in duration-150"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="relative w-full max-w-5xl p-0 overflow-hidden bg-card text-card-foreground border border-border shadow-2xl rounded-2xl animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Body */}
        <div className="grid grid-cols-1 md:grid-cols-12 min-h-[580px] max-h-[82vh] overflow-hidden">
          {/* LEFT SIDEBAR: CONTROLS & PREVIEW SWITCHERS */}
          <PreviewNectarControls
            onOpenChange={onOpenChange}
            onRandomizeAll={onRandomizeAll}
            currentUserName={currentUserName}
            avatarUrl={avatarUrl}
            bannerUrl={bannerUrl}
            bannerColor={bannerColor}
            themePrimary={themePrimary}
            themeAccent={themeAccent}
            inlineStyles={inlineStyles}
            onOpenChangeNameStyle={onOpenChangeNameStyle}
            onOpenSelectBanner={onOpenSelectBanner}
            onOpenSelectAvatar={onOpenSelectAvatar}
            onOpenThemeColorPicker={onOpenThemeColorPicker}
            onOpenUpgradePlan={onOpenUpgradePlan}
            t={t}
          />

          {/* RIGHT SHOWCASE: LIVE PROFILE CARD */}
          <PreviewNectarProfileCard
            themePrimary={themePrimary}
            bannerColor={bannerColor}
            bannerUrl={bannerUrl}
            avatarDecoration={avatarDecoration}
            avatarUrl={avatarUrl}
            currentUserName={currentUserName}
            inlineStyles={inlineStyles}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            liveActivity={liveActivity}
            connections={connections}
            bioText={bioText}
            t={t}
          />
        </div>

        {/* BOTTOM STICKY BAR */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-muted/40 border-t border-border text-xs">
          <span className="text-muted-foreground">
            {t("You're previewing what your profile could look like with Nectar")}
          </span>

          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
            >
              {t('Exit Preview')}
            </Button>
            <Button
              type="button"
              onClick={onOpenUpgradePlan}
              className="h-8 px-5 bg-gradient-to-r from-primary via-tier-nectar to-tier-nectar-end hover:opacity-95 text-tier-nectar-foreground font-bold text-xs rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>{t('Get Nectar')}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
