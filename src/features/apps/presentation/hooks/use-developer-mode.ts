import { useEffect, useState } from 'react';
import { userSettingsApi } from '@/features/user-settings/data/datasources/user-settings-api';

type AppsCategory = 'all' | 'entertainment' | 'game' | 'productivity' | 'my-apps';

export function useDeveloperMode(
  setActiveCategory: (updater: (prev: AppsCategory) => AppsCategory) => void,
) {
  const [isDeveloperMode, setIsDeveloperMode] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    userSettingsApi.getSettings().then((settings) => {
      if (mounted && settings?.developer) {
        setIsDeveloperMode(Boolean(settings.developer.developerMode));
      }
    });
    const handleDevModeChanged = (e: Event) => {
      const next = Boolean((e as CustomEvent).detail);
      setIsDeveloperMode(next);
      if (!next) {
        setActiveCategory((prev) => (prev === 'my-apps' ? 'all' : prev));
      }
    };
    window.addEventListener('anticeil_developer_mode_changed', handleDevModeChanged);
    return () => {
      mounted = false;
      window.removeEventListener('anticeil_developer_mode_changed', handleDevModeChanged);
    };
  }, [setActiveCategory]);

  return { isDeveloperMode, setIsDeveloperMode };
}
