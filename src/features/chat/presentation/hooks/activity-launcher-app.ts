import { EXTENDED_DISCORD_APPS } from '@/features/chat/domain/entities/anticeil-media-data';
import { ANTICEIL_APPS, resolveAtlasCopilotAlias } from '@/features/voice/data/voice-activities';

export function resolveActivityApp({
  appId,
  t,
}: {
  appId: string;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  const canonicalAppId = resolveAtlasCopilotAlias(appId).canonicalId || appId;
  const isFloatingAiApp =
    canonicalAppId === 'atlas-copilot' ||
    canonicalAppId === 'atlas-interview' ||
    canonicalAppId === 'atlas-live-dub';
  const appDef =
    ANTICEIL_APPS.find((a) => a.id === canonicalAppId) ||
    EXTENDED_DISCORD_APPS.find((a) => a.id === canonicalAppId);
  const isVoiceOnlyApp = Boolean((appDef as any)?.voiceOnly);

  const app = ANTICEIL_APPS.find((a) => a.id === appId) || EXTENDED_DISCORD_APPS.find((a) => a.id === appId) || {
    id: appId,
    title: appId === 'watch-together' || appId === 'youtube' ? 'Watch Together' : appId,
    developer: appId === 'watch-together' || appId === 'youtube' ? 'YouTube' : 'Community App',
    description: t('Tonton video YouTube bersama rekan secara sinkron realtime tanpa delay.'),
    icon: appId === 'watch-together' || appId === 'youtube' ? 'youtube' : appId,
    iconBg: (appId === 'watch-together' || appId === 'youtube') ? 'bg-card' : 'bg-primary',
    bannerGradient: (appId === 'watch-together' || appId === 'youtube')
      ? 'from-brand-youtube to-destructive-950'
      : 'from-primary to-accent-indigo',
  };

  return { isFloatingAiApp, isVoiceOnlyApp, app };
}
