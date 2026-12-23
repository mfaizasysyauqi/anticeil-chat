import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { cn } from '@/shared/utils';
import { StoryStrip } from '@/features/stories/presentation/components/story-strip';

interface StoryUserLike {
  id?: string;
  name?: string;
  username?: string;
  avatar?: string;
  imageUrl?: string;
}

export interface StorySidebarSectionProps {
  currentUser?: StoryUserLike | null;
  members?: StoryUserLike[];
  friends?: StoryUserLike[];
}

const STORAGE_KEY = 'anticeil_story_sidebar_collapsed';

function readCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function StorySidebarSection({
  currentUser,
  members = [],
  friends = [],
}: StorySidebarSectionProps) {
  const { t } = useTranslation();
  const [isCollapsed, setIsCollapsed] = useState(readCollapsed);

  const toggle = () => {
    setIsCollapsed((value) => {
      const next = !value;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  return (
    <div className="mb-1.5">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={!isCollapsed}
        className="mb-1.5 flex w-full cursor-pointer items-center gap-1 px-2 text-2xs font-bold text-muted-foreground/80 transition-colors hover:text-foreground label-caps select-none"
      >
        <ChevronDown
          className={cn(
            'size-3 shrink-0 transition-transform duration-200',
            isCollapsed && '-rotate-90',
          )}
        />
        <span>{t('Status')}</span>
      </button>

      {!isCollapsed && (
        <StoryStrip compact currentUser={currentUser} members={members} friends={friends} />
      )}
    </div>
  );
}
