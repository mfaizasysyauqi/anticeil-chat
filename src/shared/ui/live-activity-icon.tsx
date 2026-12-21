import { Gamepad2 } from 'lucide-react';
import {
  ANT_APPS,
  resolveInterviewCopilotAlias,
  type AntAppDefinition,
} from '@/shared/contracts/voice/voice-ant-apps';
import { PlatformLogo } from '@/shared/ui/platform-logo';
import { resolveValidAppIcon } from '@/shared/utils/app-icons';
import { cn } from '@/shared/utils/index';
import type { LiveActivityPresence } from '@/shared/api/user-settings/games-apps-api';

const KNOWN_PLATFORM_IDS = new Set([
  'github',
  'twitch',
  'youtube',
  'bluesky',
  'gmail',
  'drive',
  'notion',
  'telegram',
  'discord',
  'calendar',
  'anticeil-flow',
]);

function isImageSource(value: string): boolean {
  return value.startsWith('http') || value.startsWith('/') || value.startsWith('data:');
}

function resolveActivityApp(
  activity: Partial<LiveActivityPresence> | null | undefined,
): AntAppDefinition | null {
  if (!activity) return null;
  const candidates = [activity.appId, activity.icon].filter(
    (value): value is string => Boolean(value && value.trim()),
  );

  for (const candidate of candidates) {
    const canonicalId = resolveInterviewCopilotAlias(candidate).canonicalId;
    const match = ANT_APPS.find(
      (app) => app.id === candidate || app.id === canonicalId,
    );
    if (match) return match;
  }

  const title = activity.title?.trim().toLowerCase();
  if (!title) return null;
  return ANT_APPS.find((app) => app.title.toLowerCase() === title) || null;
}

interface LiveActivityIconProps {
  activity: Partial<LiveActivityPresence> | null | undefined;
  className?: string;
  imageClassName?: string;
}

export function LiveActivityIcon({
  activity,
  className,
  imageClassName,
}: LiveActivityIconProps) {
  const app = resolveActivityApp(activity);

  if (app) {
    const Icon = resolveValidAppIcon(app);
    if (app.logoUrl) {
      return (
        <img
          src={app.logoUrl}
          alt={app.title}
          className={cn('object-contain shrink-0', className, imageClassName)}
        />
      );
    }
    return (
      <Icon
        aria-hidden
        className={cn('shrink-0', app.iconColor || 'text-primary', className)}
      />
    );
  }

  const raw = activity?.icon?.trim() || '';
  if (raw && isImageSource(raw)) {
    return (
      <img
        src={raw}
        alt={activity?.title || ''}
        className={cn('object-contain shrink-0', className, imageClassName)}
      />
    );
  }

  const platformId = raw.toLowerCase();
  if (KNOWN_PLATFORM_IDS.has(platformId) || activity?.type === 'connection') {
    return (
      <PlatformLogo
        platformId={KNOWN_PLATFORM_IDS.has(platformId) ? platformId : activity?.title?.toLowerCase()}
        className={className}
      />
    );
  }

  if (raw && raw.length <= 4) {
    return <span className={cn('leading-none shrink-0', className)}>{raw}</span>;
  }

  return <Gamepad2 aria-hidden className={cn('shrink-0', className)} />;
}
