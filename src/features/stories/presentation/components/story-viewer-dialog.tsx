import { useCallback, useEffect, useState } from 'react';
import { Pencil, Send, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

import { useTranslation } from '@/core/i18n';
import { Button } from '@/shared/ui/button';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { Dialog, DialogContent } from '@/shared/ui/dialog';
import { messagesApi } from '@/shared/api/chat/messages-api';
import { getDmChannelId } from '@/shared/storage/chat-storage';
import { cn } from '@/shared/utils';
import { storiesApi } from '@/features/stories/data/services/stories-api';
import type {
  StoryGroup,
  StoryViewerEntry,
} from '@/features/stories/domain/entities/story';

dayjs.extend(relativeTime);

const IMAGE_DURATION_MS = 6000;
const REACTION_EMOJIS = ['❤️', '😂', '😮', '😢', '👍', '🔥'];

export interface StoryViewerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group: StoryGroup | null;
  currentUserId?: string;
  resolveUser: (userId: string) => { name: string; avatar?: string | null };
  onDeleteStory: (id: string) => Promise<void>;
  onUpdateStory: (
    id: string,
    payload: { caption?: string; privacy?: 'friends' | 'everyone' },
  ) => Promise<void>;
  onMarkViewed: (id: string) => void;
  onToggleReaction: (id: string, emoji: string, mine: boolean) => Promise<void>;
}

export function StoryViewerDialog({
  open,
  onOpenChange,
  group,
  currentUserId,
  resolveUser,
  onDeleteStory,
  onUpdateStory,
  onMarkViewed,
  onToggleReaction,
}: StoryViewerDialogProps) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [viewers, setViewers] = useState<StoryViewerEntry[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [captionDraft, setCaptionDraft] = useState('');
  const [privacyDraft, setPrivacyDraft] = useState<'friends' | 'everyone'>('friends');
  const [isSaving, setIsSaving] = useState(false);
  const [replyDraft, setReplyDraft] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);

  const stories = group?.stories ?? [];
  const story = stories[Math.min(index, stories.length - 1)] ?? null;
  const isOwn = Boolean(group && currentUserId && group.userId === currentUserId);
  const author = group ? resolveUser(group.userId) : { name: '', avatar: null };

  useEffect(() => {
    if (open) setIndex(0);
  }, [open, group?.userId]);

  useEffect(() => {
    setIsEditing(false);
  }, [story?.id]);

  useEffect(() => {
    if (stories.length === 0) {
      if (open) onOpenChange(false);
      return;
    }
    if (index <= stories.length - 1) return;
    setIndex(stories.length - 1);
  }, [open, index, stories.length, onOpenChange]);

  useEffect(() => {
    if (!open || !story || isOwn || story.viewed) return;
    onMarkViewed(story.id);
  }, [open, story?.id, story?.viewed, isOwn, onMarkViewed]);

  const goNext = useCallback(() => {
    if (index + 1 < stories.length) {
      setIndex(index + 1);
    } else {
      onOpenChange(false);
    }
  }, [index, stories.length, onOpenChange]);

  const goPrev = useCallback(() => {
    setIndex((current) => Math.max(0, current - 1));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, goNext, goPrev]);

  useEffect(() => {
    if (!open || !story || story.mediaType !== 'image') return;
    const timer = window.setTimeout(goNext, IMAGE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [open, story?.id, story?.mediaType, goNext]);

  useEffect(() => {
    if (!open || !story || !isOwn) {
      setViewers([]);
      return;
    }
    let cancelled = false;
    storiesApi
      .viewers(story.id)
      .then((list) => {
        if (!cancelled) setViewers(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, story?.id, isOwn]);

  const handleDelete = async (id: string) => {
    try {
      const wasLastStory = stories.length <= 1;
      await onDeleteStory(id);
      if (wasLastStory) {
        onOpenChange(false);
      } else if (index > 0) {
        setIndex(index - 1);
      }
    } catch {
      toast.error(t('Gagal menghapus status.'));
    }
  };

  const startEdit = () => {
    if (!story) return;
    setCaptionDraft(story.caption);
    setPrivacyDraft(story.privacy);
    setIsEditing(true);
  };

  const saveEdit = async () => {
    if (!story || isSaving) return;
    setIsSaving(true);
    try {
      await onUpdateStory(story.id, { caption: captionDraft.trim(), privacy: privacyDraft });
      setIsEditing(false);
    } catch {
      toast.error(t('Gagal menyimpan status.'));
    } finally {
      setIsSaving(false);
    }
  };

  const sendReply = async () => {
    const message = replyDraft.trim();
    if (!message || !group || !currentUserId || isSendingReply) return;

    setIsSendingReply(true);

    try {
      const context = story
        ? story.caption.trim() ||
          (story.mediaType === 'video' ? t('Video') : t('Foto'))
        : '';
      const content = context
        ? `↩ ${t('Membalas status')}: "${context.slice(0, 80)}"\n${message}`
        : message;
      await messagesApi.sendMessage(getDmChannelId(currentUserId, group.userId), {
        content,
      });
      setReplyDraft('');
      toast.success(t('Balasan terkirim.'));
    } catch {
      toast.error(t('Gagal mengirim balasan.'));
    } finally {
      setIsSendingReply(false);
    }
  };

  return (
    <Dialog open={open && Boolean(story && group)} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        size="md"
        className="gap-0 overflow-hidden rounded-2xl border-border bg-black p-0"
      >
        {story && group ? (
          <div className="relative flex max-h-[calc(100svh-4rem)] flex-col overflow-hidden bg-black text-white">
            <div className="absolute inset-x-0 top-0 z-30 flex gap-1 px-2 pt-2">
              {stories.map((item, storyIndex) => (
                <span
                  key={item.id}
                  className={cn(
                    'h-0.5 flex-1 rounded-full transition-colors',
                    storyIndex <= index ? 'bg-white' : 'bg-white/30',
                  )}
                />
              ))}
            </div>

            <div className="absolute inset-x-0 top-3 z-30 flex items-center gap-2 px-3 pt-3">
              <CommunityAvatar name={author.name} imageUrl={author.avatar} size={24} />
              <span className="min-w-0 truncate text-xs font-semibold">{author.name}</span>
              <span className="shrink-0 text-2xs text-white/70">
                {dayjs(story.createdAt).fromNow()}
              </span>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="ml-auto shrink-0 cursor-pointer rounded p-1 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                aria-label={t('Tutup')}
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="relative flex h-[min(56vh,26rem)] w-full items-center justify-center bg-black pt-10">
              {story.mediaType === 'video' ? (
                <video
                  key={story.id}
                  src={story.mediaUrl}
                  autoPlay
                  playsInline
                  controls
                  onEnded={goNext}
                  className="h-full w-full object-contain"
                />
              ) : (
                <img
                  key={story.id}
                  src={story.mediaUrl}
                  alt={story.caption || author.name}
                  className="h-full w-full object-contain"
                />
              )}
              {story.mediaType !== 'video' && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label={t('Sebelumnya')}
                    className="absolute inset-y-0 left-0 w-1/3 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label={t('Berikutnya')}
                    className="absolute inset-y-0 right-0 w-1/3 cursor-pointer"
                  />
                </>
              )}
            </div>

            <div className="max-h-48 shrink-0 overflow-y-auto border-t border-white/10 bg-zinc-950/95 p-3 custom-scrollbar">
              {!isEditing && story.caption && (
                <p className="pb-2 text-xs text-white/90">{story.caption}</p>
              )}

              {isOwn ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-2xs text-white/70">
                      {t('{{count}} dilihat', { count: story.viewCount })}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1 text-2xs text-white/70 hover:text-white cursor-pointer"
                        onClick={startEdit}
                      >
                        <Pencil className="size-3" />
                        {t('Edit')}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1 text-2xs text-destructive-text hover:text-destructive-text cursor-pointer"
                        onClick={() => void handleDelete(story.id)}
                      >
                        <Trash2 className="size-3" />
                        {t('Hapus')}
                      </Button>
                    </div>
                  </div>

                  {isEditing && (
                    <div className="space-y-2">
                      <textarea
                        value={captionDraft}
                        onChange={(event) => setCaptionDraft(event.target.value)}
                        maxLength={280}
                        rows={2}
                        placeholder={t('Caption status...')}
                        className="w-full resize-none rounded-md border border-white/15 bg-white/5 px-2 py-1.5 text-xs text-white outline-none placeholder:text-white/40"
                      />
                      <select
                        value={privacyDraft}
                        onChange={(event) =>
                          setPrivacyDraft(event.target.value as 'friends' | 'everyone')
                        }
                        className="h-7 w-full rounded-md border border-white/15 bg-zinc-900 px-2 text-xs text-white"
                      >
                        <option value="friends">{t('Teman')}</option>
                        <option value="everyone">{t('Semua orang')}</option>
                      </select>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          loading={isSaving}
                          className="h-7 text-2xs cursor-pointer"
                          onClick={() => void saveEdit()}
                        >
                          {t('Simpan')}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-2xs text-white/70 hover:text-white cursor-pointer"
                          onClick={() => setIsEditing(false)}
                        >
                          {t('Batal')}
                        </Button>
                      </div>
                    </div>
                  )}

                  {!isEditing && viewers.length > 0 && (
                    <ul className="space-y-1">
                      {viewers.map((viewer) => {
                        const user = resolveUser(viewer.userId);
                        return (
                          <li key={viewer.userId} className="flex items-center gap-2">
                            <CommunityAvatar name={user.name} imageUrl={user.avatar} size={18} />
                            <span className="truncate text-2xs text-white/80">{user.name}</span>
                            <span className="ml-auto shrink-0 text-3xs text-white/40">
                              {dayjs(viewer.viewedAt).fromNow()}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {!isEditing && (story.reactions?.length ?? 0) > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {story.reactions?.map((reaction) => (
                        <span
                          key={reaction.emoji}
                          className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/80"
                        >
                          {reaction.emoji} {reaction.count}
                        </span>
                      ))}
                    </div>
                  )}

                  {!isEditing && (story.reactionUsers?.length ?? 0) > 0 && (
                    <ul className="space-y-1">
                      {story.reactionUsers?.map((entry, entryIndex) => {
                        const user = resolveUser(entry.userId);
                        return (
                          <li
                            key={`${entry.userId}-${entry.emoji}-${entryIndex}`}
                            className="flex items-center gap-2"
                          >
                            <CommunityAvatar name={user.name} imageUrl={user.avatar} size={16} />
                            <span className="truncate text-2xs text-white/80">{user.name}</span>
                            <span className="text-xs">{entry.emoji}</span>
                            <span className="ml-auto shrink-0 text-3xs text-white/40">
                              {dayjs(entry.reactedAt).fromNow()}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-1">
                    {REACTION_EMOJIS.map((emoji) => {
                      const reaction = story.reactions?.find((entry) => entry.emoji === emoji);
                      return (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() =>
                            void onToggleReaction(story.id, emoji, Boolean(reaction?.mine))
                          }
                          className={cn(
                            'flex h-7 items-center gap-1 rounded-full px-2 text-sm transition-colors cursor-pointer',
                            reaction?.mine ? 'bg-primary/30' : 'hover:bg-white/10',
                          )}
                        >
                          <span>{emoji}</span>
                          {reaction && reaction.count > 0 && (
                            <span className="text-2xs text-white/70">{reaction.count}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      value={replyDraft}
                      onChange={(event) => setReplyDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault();
                          void sendReply();
                        }
                      }}
                      placeholder={t('Balas story...')}
                      className="h-8 min-w-0 flex-1 rounded-full border border-white/15 bg-white/5 px-3 text-xs text-white outline-none placeholder:text-white/40"
                    />
                    <Button
                      size="sm"
                      loading={isSendingReply}
                      disabled={!replyDraft.trim()}
                      onClick={() => void sendReply()}
                      className="h-8 cursor-pointer"
                    >
                      {!isSendingReply && <Send className="size-3.5" />}
                    </Button>
                  </div>

                  <p className="text-2xs text-white/50">{t('Hilang otomatis setelah 24 jam.')}</p>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
