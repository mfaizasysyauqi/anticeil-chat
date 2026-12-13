import { getNativeApp } from '@/shared/contracts/ant-apps/native-apps-registry';
import { EXTENDED_DISCORD_APPS } from '@/shared/contracts/media/anticeil-media-data';
import { resolveAtlasCopilotAlias } from '@/shared/contracts/voice/voice-activities';

export function resolveActivityApp({
  appId,
  t,
}: {
  appId: string;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  const canonicalAppId = resolveAtlasCopilotAlias(appId).canonicalId || appId;
  const isFloatingAiApp = canonicalAppId === 'atlas-copilot';
  const appDef =
    getNativeApp(canonicalAppId) ||
    EXTENDED_DISCORD_APPS.find((a) => a.id === canonicalAppId);
  const isVoiceOnlyApp = Boolean((appDef as any)?.voiceOnly);

  const isYoutube = appId === 'youtube';

  const app = getNativeApp(appId) || EXTENDED_DISCORD_APPS.find((a) => a.id === appId) || {
    id: appId,
    title: isYoutube ? 'Watch Together' : appId,
    developer: isYoutube ? 'YouTube' : 'Community App',
    description: t('Tonton video YouTube bersama rekan secara sinkron realtime tanpa delay.'),
    icon: isYoutube ? 'youtube' : appId,
    iconBg: isYoutube ? 'bg-card' : 'bg-primary',
    bannerGradient: isYoutube
      ? 'from-brand-youtube to-destructive-950'
      : 'from-primary to-accent-indigo',
  };

  return { isFloatingAiApp, isVoiceOnlyApp, app };
}
