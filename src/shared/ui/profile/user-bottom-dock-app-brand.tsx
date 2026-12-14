import { Play } from 'lucide-react';
import { AppLogo } from '@/shared/ui/app-logo';
import { getNativeApp, NATIVE_APPS } from '@/shared/contracts/ant-apps/native-apps-registry';

export function getAppBrand(appId: string | null | undefined) {
  if (!appId) return null;
  const raw = appId.toLowerCase().trim();
  const def =
    getNativeApp(raw) ||
    NATIVE_APPS.find(
      (app) => raw.includes(app.id.toLowerCase()) || raw.includes(app.title.toLowerCase()),
    );

  if (def) {
    return {
      id: def.id,
      title: def.title,
      renderIcon: () => (
        <AppLogo
          icon={def.icon || Play}
          logoUrl={def.logoUrl}
          title={def.title}
          iconColor={def.iconColor}
          className="size-8 rounded-lg shadow-xs"
          borderClassName="border"
          paddingClassName={def.logoUrl ? 'p-0' : 'p-1.5'}
        />
      ),
    };
  }

  return {
    id: raw,
    title: raw.charAt(0).toUpperCase() + raw.slice(1),
    renderIcon: () => (
      <AppLogo
        icon={Play}
        title={raw}
        iconColor="text-primary"
        className="size-8 rounded-lg shadow-xs"
        borderClassName="border"
        paddingClassName="p-1.5"
      />
    ),
  };
}
