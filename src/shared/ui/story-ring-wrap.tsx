import type { ReactNode } from 'react';

export function StoryRingWrap({ active, children }: { active: boolean; children: ReactNode }) {
  if (!active) return <>{children}</>;
  return (
    <span className="shrink-0 rounded-full bg-gradient-to-tr from-primary via-accent-pink to-accent-cyan p-[1.5px]">
      <span className="block rounded-full bg-sidebar p-[1.5px]">{children}</span>
    </span>
  );
}
