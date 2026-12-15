import { cn } from '@/shared/utils/index';

export interface AppShopTagBadgeProps {
  tag: string;
  tagColor: string;
}

export function AppShopTagBadge({ tag, tagColor }: AppShopTagBadgeProps) {
  return (
    <span
      className={cn(
        'shrink-0 rounded border px-1.5 py-0.5 text-3xs font-bold transition-colors',
        tagColor,
        'group-data-[highlighted]:border-white/60 group-data-[highlighted]:bg-white/20 group-data-[highlighted]:text-white',
      )}
    >
      {tag}
    </span>
  );
}
