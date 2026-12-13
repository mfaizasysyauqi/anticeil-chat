import type { ColonyChannel, ColonyMember } from '@/core/types';
import { useTranslation } from '@/core/i18n/index';

type Translate = (key: string, params?: Record<string, string | number>) => string;

function isDirectChannel(channel: ColonyChannel | null | undefined): boolean {
  return Boolean(
    channel?.isDirectMessage ||
      channel?.category === 'DIRECT MESSAGES' ||
      channel?.id?.startsWith('dm-'),
  );
}

function resolveTypingName({
  userId,
  members,
  activeChannel,
}: {
  userId: string;
  members?: ColonyMember[];
  activeChannel?: ColonyChannel | null;
}): string | null {
  const member = members?.find((entry) => String(entry.id) === userId);
  if (member) return member.nickname || member.name || member.username || null;

  if (isDirectChannel(activeChannel) && activeChannel?.id?.includes(userId)) {
    return activeChannel.name;
  }

  return null;
}

function buildTypingLabel({
  names,
  count,
  t,
}: {
  names: string[];
  count: number;
  t: Translate;
}): string {
  if (count <= 0) return '';
  if (count === 1) return t('{{name}} sedang mengetik…', { name: names[0] });
  if (count === 2) {
    return t('{{first}} dan {{second}} sedang mengetik…', {
      first: names[0],
      second: names[1],
    });
  }
  return t('{{first}}, {{second}}, dan {{count}} lainnya sedang mengetik…', {
    first: names[0],
    second: names[1],
    count: count - 2,
  });
}

export function TypingIndicator({ userIds, members, activeChannel }: TypingIndicatorProps) {
  const { t } = useTranslation();
  const uniqueIds = [...new Set(userIds)];
  const names = uniqueIds.map(
    (userId) =>
      resolveTypingName({ userId, members, activeChannel }) ?? t('Seseorang'),
  );
  const label = buildTypingLabel({ names, count: uniqueIds.length, t });

  return (
    <div
      className="flex h-4 items-center gap-1.5 overflow-hidden text-2xs text-muted-foreground"
      aria-live="polite"
    >
      {uniqueIds.length > 0 && (
        <>
          <span className="inline-flex shrink-0 items-center gap-0.5" aria-hidden>
            {[0, 1, 2].map((dot) => (
              <span
                key={dot}
                className="size-1 animate-bounce rounded-full bg-muted-foreground motion-reduce:animate-none"
                style={{ animationDelay: `${dot * 150}ms`, animationDuration: '900ms' }}
              />
            ))}
          </span>
          <span className="truncate">{label}</span>
        </>
      )}
    </div>
  );
}

interface TypingIndicatorProps {
  userIds: string[];
  members?: ColonyMember[];
  activeChannel?: ColonyChannel | null;
}
