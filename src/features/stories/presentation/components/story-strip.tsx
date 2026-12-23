import { useCallback, useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { StoryRing } from '@/features/stories/presentation/components/story-ring';
import { StoryComposerDialog } from '@/features/stories/presentation/components/story-composer-dialog';
import { StoryViewerDialog } from '@/features/stories/presentation/components/story-viewer-dialog';
import { useStories } from '@/features/stories/presentation/hooks/use-stories';

interface StoryUserLike {
  id?: string;
  name?: string;
  username?: string;
  avatar?: string;
  imageUrl?: string;
}

export interface StoryStripProps {
  currentUser?: StoryUserLike | null;
  members?: StoryUserLike[];
  friends?: StoryUserLike[];
}

export function StoryStrip({ currentUser, members = [], friends = [] }: StoryStripProps) {
  const { t } = useTranslation();
  const { groups, create, update, remove, markViewed, toggleReaction, isLoading } = useStories(
    Boolean(currentUser),
  );
  const [composerOpen, setComposerOpen] = useState(false);
  const [viewerUserId, setViewerUserId] = useState<string | null>(null);

  const resolveUser = useCallback(
    (userId: string) => {
      if (currentUser?.id === userId) {
        return {
          name: currentUser?.name || currentUser?.username || 'Saya',
          avatar: currentUser?.imageUrl || currentUser?.avatar || null,
        };
      }
      const entry =
        friends.find((friend) => friend.id === userId) ??
        members.find((member) => member.id === userId);
      return {
        name: entry?.name || entry?.username || 'Pengguna',
        avatar: entry?.avatar || entry?.imageUrl || null,
      };
    },
    [currentUser, friends, members],
  );

  const myGroup = groups.find((group) => group.userId === currentUser?.id) ?? null;
  const otherGroups = groups.filter((group) => group.userId !== currentUser?.id);
  const viewerGroup = groups.find((group) => group.userId === viewerUserId) ?? null;
  const me = resolveUser(currentUser?.id || '');

  return (
    <div className="border-b border-border/50">
      <div className="no-scrollbar flex items-start gap-3 overflow-x-auto px-3 py-2.5">
        <div className="flex w-16 shrink-0 flex-col items-center gap-1">
          <div className="relative">
            <button
              type="button"
              onClick={() => (myGroup ? setViewerUserId(myGroup.userId) : setComposerOpen(true))}
              className="cursor-pointer"
              aria-label={t('Status saya')}
            >
              <StoryRing
                name={me.name}
                imageUrl={me.avatar}
                hasUnseen={Boolean(myGroup?.hasUnseen)}
              />
            </button>
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="absolute bottom-0 right-0 flex size-4 cursor-pointer items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground"
              aria-label={t('Tambah status')}
            >
              <Plus className="size-2.5" />
            </button>
          </div>
          <span className="w-full truncate text-center text-2xs text-muted-foreground">
            {t('Status saya')}
          </span>
        </div>

        {otherGroups.map((group) => {
          const user = resolveUser(group.userId);
          return (
            <button
              key={group.userId}
              type="button"
              onClick={() => setViewerUserId(group.userId)}
              className="flex w-16 shrink-0 cursor-pointer flex-col items-center gap-1"
            >
              <StoryRing name={user.name} imageUrl={user.avatar} hasUnseen={group.hasUnseen} />
              <span className="w-full truncate text-center text-2xs text-muted-foreground">
                {user.name}
              </span>
            </button>
          );
        })}

        {!isLoading && otherGroups.length === 0 && (
          <p className="self-center text-2xs text-muted-foreground">
            {t('Belum ada status dari teman.')}
          </p>
        )}
      </div>

      <StoryComposerDialog
        open={composerOpen}
        onOpenChange={setComposerOpen}
        onCreate={create}
      />
      <StoryViewerDialog
        open={viewerUserId !== null}
        onOpenChange={(open) => {
          if (!open) setViewerUserId(null);
        }}
        group={viewerGroup}
        currentUserId={currentUser?.id}
        resolveUser={resolveUser}
        onDeleteStory={remove}
        onUpdateStory={update}
        onMarkViewed={markViewed}
        onToggleReaction={toggleReaction}
      />
    </div>
  );
}
