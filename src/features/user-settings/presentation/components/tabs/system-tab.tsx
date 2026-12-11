import { useState, useEffect } from 'react';
import { userSettingsApi, SystemSettings, DEFAULT_SYSTEM_SETTINGS } from '@/features/user-settings/data/datasources/user-settings-api';
import { loadInitialSystem } from '@/features/user-settings/presentation/components/tabs/system/load-initial-system';
import { SystemGeneralSection } from '@/features/user-settings/presentation/components/tabs/system/system-general-section';
import { SystemCustomKeybindsSection } from '@/features/user-settings/presentation/components/tabs/system/system-custom-keybinds-section';
import { SystemDefaultKeybindsSection } from '@/features/user-settings/presentation/components/tabs/system/system-default-keybinds-section';
import { SystemHelperSection } from '@/features/user-settings/presentation/components/tabs/system/system-helper-section';
import { SystemAdvancedSection } from '@/features/user-settings/presentation/components/tabs/system/system-advanced-section';

export interface SystemTabProps {
  activeSection?: string;
}

export function SystemTab({ activeSection: _activeSection = 'system' }: SystemTabProps) {
  const [initial] = useState<SystemSettings>(loadInitialSystem);

  // SYSTEM STATES (Discord Parity)
  // ==========================================
  const [autoStartApp, setAutoStartApp] = useState(initial.autoStartApp);
  const [startMinimized, setStartMinimized] = useState(initial.startMinimized);
  const [minimizeToTray, setMinimizeToTray] = useState(initial.minimizeToTray);
  const [enableHardwareAcceleration, setEnableHardwareAcceleration] = useState(initial.enableHardwareAcceleration);

  // Custom Keybinds
  const [customKeybinds, setCustomKeybinds] = useState<Array<{
    id: string;
    action: string;
    keybind: string;
    enabled: boolean;
  }>>(initial.customKeybinds || DEFAULT_SYSTEM_SETTINGS.customKeybinds);

  useEffect(() => {
    userSettingsApi.getSettings().then((s) => {
      if (s?.system) {
        const sys = s.system;
        if (sys.autoStartApp !== undefined) setAutoStartApp(sys.autoStartApp);
        if (sys.startMinimized !== undefined) setStartMinimized(sys.startMinimized);
        if (sys.minimizeToTray !== undefined) setMinimizeToTray(sys.minimizeToTray);
        if (sys.enableHardwareAcceleration !== undefined) setEnableHardwareAcceleration(sys.enableHardwareAcceleration);
        if (sys.systemHelperInstalled !== undefined) setIsSystemHelperInstalled(Boolean(sys.systemHelperInstalled));
        if (sys.customKeybinds) setCustomKeybinds(sys.customKeybinds);
      }
    });

    // Sync actual OS autostart state when running in Tauri desktop app
    const tauriInvoke =
      typeof window !== 'undefined'
        ? (window as any).__TAURI_INTERNALS__?.invoke ||
          (window as any).__TAURI__?.core?.invoke
        : null;
    if (tauriInvoke) {
      tauriInvoke('is_autostart_enabled')
        .then((enabled: boolean) => {
          if (typeof enabled === 'boolean') {
            setAutoStartApp(enabled);
          }
        })
        .catch(() => {});
    }
  }, []);

  const persistSystem = (partial: Partial<SystemSettings>) => {
    userSettingsApi.updateSettings({
      system: partial as any,
    });
  };
  const updateAndPersistKeybinds = (
    updater: (prev: SystemSettings['customKeybinds']) => SystemSettings['customKeybinds'],
  ) => {
    setCustomKeybinds((prev) => {
      const next = updater(prev);
      persistSystem({ customKeybinds: next });
      return next;
    });
  };

  const isDesktopApp =
    typeof window !== 'undefined' &&
    Boolean((window as any).__TAURI_INTERNALS__ || (window as any).__TAURI__);
  const [isSystemHelperInstalled, setIsSystemHelperInstalled] = useState(
    Boolean(initial.systemHelperInstalled),
  );

  return (
    <div className="space-y-8 divide-y divide-border/50">
      <SystemGeneralSection
        autoStartApp={autoStartApp}
        setAutoStartApp={setAutoStartApp}
        startMinimized={startMinimized}
        setStartMinimized={setStartMinimized}
        minimizeToTray={minimizeToTray}
        setMinimizeToTray={setMinimizeToTray}
        enableHardwareAcceleration={enableHardwareAcceleration}
        setEnableHardwareAcceleration={setEnableHardwareAcceleration}
        persistSystem={persistSystem}
      />

      <SystemCustomKeybindsSection
        customKeybinds={customKeybinds}
        updateAndPersistKeybinds={updateAndPersistKeybinds}
        isSystemHelperInstalled={isSystemHelperInstalled}
        setIsSystemHelperInstalled={setIsSystemHelperInstalled}
        isDesktopApp={isDesktopApp}
        persistSystem={persistSystem}
      />

      <SystemDefaultKeybindsSection />

      <SystemHelperSection
        isDesktopApp={isDesktopApp}
        isSystemHelperInstalled={isSystemHelperInstalled}
        setIsSystemHelperInstalled={setIsSystemHelperInstalled}
        persistSystem={persistSystem}
      />

      <SystemAdvancedSection
        autoStartApp={autoStartApp}
        startMinimized={startMinimized}
        minimizeToTray={minimizeToTray}
        enableHardwareAcceleration={enableHardwareAcceleration}
        isSystemHelperInstalled={isSystemHelperInstalled}
      />
    </div>
  );
}
