import React, { useState, useEffect } from 'react';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import {
  userSettingsApi,
  DEFAULT_USER_SETTINGS,
} from '@/shared/api/user-settings/user-settings-api';
import { desktopOverlayBridge, overlayApi } from '@/shared/api/overlay/overlay-api';
import { formatKeyboardEventToKeybind } from '@/shared/utils/keybind-utils';
import { useOverlaySettings } from '@/shared/hooks/overlay/use-overlay-settings';
import type { OverlayReportItem } from '@/shared/contracts/overlay/overlay';;
import { OverlayVoiceWidgetSection } from '@/features/user-settings/presentation/components/tabs/games-apps/overlay-voice-widget-section';
import { OverlayOverviewSection } from '@/features/user-settings/presentation/components/tabs/games-apps/overlay-overview-section';
import { OverlayWidgetsSection } from '@/features/user-settings/presentation/components/tabs/games-apps/overlay-widgets-section';
import { OverlayNotificationsSection } from '@/features/user-settings/presentation/components/tabs/games-apps/overlay-notifications-section';
import { OverlayReportDialog } from '@/features/user-settings/presentation/components/tabs/games-apps/overlay-report-dialog';

export interface GameOverlaySubtabProps {
  currentUser?: any;
  currentUserName?: string;
}

export function GameOverlaySubtab({
  currentUser,
  currentUserName,
}: GameOverlaySubtabProps = {}) {
  const { t } = useTranslation();
  const { overlay, updateOverlay } = useOverlaySettings(true);

  const [isEditingOverlayKeybind, setIsEditingOverlayKeybind] = useState(false);
  const [tempOverlayKeybind, setTempOverlayKeybind] = useState(
    overlay.overlayLockKeybind || DEFAULT_USER_SETTINGS.overlay.overlayLockKeybind,
  );
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);
  const [reportsHistory, setReportsHistory] = useState<OverlayReportItem[]>([]);

  const isDesktop = desktopOverlayBridge.isDesktopRuntime();
  const opacity = Math.min(100, Math.max(55, Number(overlay.overlayOpacity) || 92));

  useEffect(() => {
    let active = true;
    void userSettingsApi.getSettings().then((s) => {
      if (active && s?.overlay?.overlayLockKeybind) {
        setTempOverlayKeybind(s.overlay.overlayLockKeybind);
      }
    });
    void overlayApi.getReports().then((list) => {
      if (active) setReportsHistory(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleResetOverlayWidgets = () => {
    updateOverlay({
      widgetVoice: true,
      widgetQuickActions: true,
      widgetNotifications: true,
      widgetChat: true,
      widgetActivity: true,
      widgetVideo: true,
      widgetStreams: true,
      overlayOpacity: 92,
      widgetPositions: {},
    });
    toast.success(t('Tata letak widget overlay dikembalikan ke default!'));
  };

  const handleKeybindCapture = (e: React.KeyboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      setIsEditingOverlayKeybind(false);
      return;
    }
    const formatted = formatKeyboardEventToKeybind(e.nativeEvent);
    if (formatted) {
      setTempOverlayKeybind(formatted);
    }
  };

  return (
    <div className="space-y-8 divide-y divide-border/50">
      <OverlayOverviewSection
        overlay={overlay}
        updateOverlay={updateOverlay}
        isDesktop={isDesktop}
        opacity={opacity}
        isEditingOverlayKeybind={isEditingOverlayKeybind}
        tempOverlayKeybind={tempOverlayKeybind}
        onTempOverlayKeybindChange={setTempOverlayKeybind}
        onEditingOverlayKeybindChange={setIsEditingOverlayKeybind}
        onKeybindCapture={handleKeybindCapture}
        reportsHistory={reportsHistory}
        onOpenReportDialog={() => setIsReportDialogOpen(true)}
      />

      <OverlayWidgetsSection
        overlay={overlay}
        updateOverlay={updateOverlay}
        onReset={handleResetOverlayWidgets}
      />

      <OverlayVoiceWidgetSection
        overlayAvatarSize={overlay.overlayAvatarSize}
        setOverlayAvatarSize={(val) => updateOverlay({ overlayAvatarSize: val })}
        overlayDisplayNames={overlay.overlayDisplayNames}
        setOverlayDisplayNames={(val) =>
          updateOverlay({ overlayDisplayNames: val })
        }
        overlayDisplayUsers={overlay.overlayDisplayUsers}
        setOverlayDisplayUsers={(val) =>
          updateOverlay({ overlayDisplayUsers: val })
        }
        isVoiceWidgetPinned={overlay.isVoiceWidgetPinned}
        setIsVoiceWidgetPinned={(val) =>
          updateOverlay({
            isVoiceWidgetPinned:
              typeof val === 'function'
                ? val(overlay.isVoiceWidgetPinned)
                : val,
          })
        }
        t={t}
        currentUser={currentUser}
        currentUserName={currentUserName}
      />

      <OverlayNotificationsSection overlay={overlay} updateOverlay={updateOverlay} />

      <OverlayReportDialog
        open={isReportDialogOpen}
        onOpenChange={setIsReportDialogOpen}
        overlay={overlay}
        isDesktop={isDesktop}
        onReportSubmitted={(report) => setReportsHistory((prev) => [report, ...prev])}
      />
    </div>
  );
}
