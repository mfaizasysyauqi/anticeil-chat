import { getAntApp } from '@/shared/contracts/ant-apps/ant-apps-registry';
import { EXTENDED_DISCORD_APPS } from '@/shared/contracts/media/anticeil-media-data';
import { resolveInterviewCopilotAlias } from '@/shared/contracts/voice/voice-ant-apps';

export function resolveAntAppApp({
  appId,
  t,
}: {
  appId: string;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  const canonicalAppId = resolveInterviewCopilotAlias(appId).canonicalId || appId;
  const appDef =
    getAntApp(canonicalAppId) ||
    EXTENDED_DISCORD_APPS.find((a) => a.id === canonicalAppId);
  const isVoiceOnlyApp =
    Boolean((appDef as any)?.voiceOnly) && !Boolean((appDef as any)?.supportsStandalone);

  const isYoutube = appId === 'youtube';

  const app = getAntApp(appId) || EXTENDED_DISCORD_APPS.find((a) => a.id === appId) || {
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

  return { isVoiceOnlyApp, app };
}
