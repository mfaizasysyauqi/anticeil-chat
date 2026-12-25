import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { cn } from '@/shared/utils';

export interface StoryRingProps {
  name: string;
  imageUrl?: string | null;
  size?: number;
  hasUnseen: boolean;
  className?: string;
}

export function StoryRing({ name, imageUrl, size = 40, hasUnseen, className }: StoryRingProps) {
  return (
    <div
      className={cn(
        'rounded-full p-[2px] transition-colors',
        hasUnseen
          ? 'bg-gradient-to-tr from-primary via-accent-pink to-accent-cyan'
          : 'bg-border',
        className,
      )}
    >
      <div className="flex items-center justify-center rounded-full bg-background p-[2px] leading-none">
        <CommunityAvatar name={name} imageUrl={imageUrl} size={size} />
      </div>
    </div>
  );
}
