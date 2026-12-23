import { useCallback, useEffect, useMemo, useState } from 'react';
import { Send, Share2, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import { Button } from '@/shared/ui/button';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import {
  meetingNotesApi,
  type NoteCommentDto,
  type NoteShareDto,
} from '@/features/notetaker/data/services/meeting-notes-api';
import type { Colony } from '@/core/types';

function readCurrentUser(): { id: string; name: string } {
  try {
    const parsed = JSON.parse(localStorage.getItem('anticeil_current_user') || '{}');
    return {
      id: typeof parsed?.id === 'string' ? parsed.id : '',
      name:
        typeof parsed?.name === 'string'
          ? parsed.name
          : typeof parsed?.username === 'string'
            ? parsed.username
            : 'Pengguna',
    };
  } catch {
    return { id: '', name: 'Pengguna' };
  }
}

interface NoteCollaborationPanelProps {
  noteId: string;
}

export function NoteCollaborationPanel({ noteId }: NoteCollaborationPanelProps) {
  const { t } = useTranslation();
  const currentUser = useMemo(readCurrentUser, []);
  const [comments, setComments] = useState<NoteCommentDto[]>([]);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [shares, setShares] = useState<NoteShareDto[] | null>(null);
  const [colonies, setColonies] = useState<Colony[]>([]);
  const [isSharing, setIsSharing] = useState(false);

  const loadComments = useCallback(async () => {
    try {
      setComments(await meetingNotesApi.listComments(noteId));
    } catch {}
  }, [noteId]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  useEffect(() => {
    let cancelled = false;

    meetingNotesApi
      .listShares(noteId)
      .then((ids) => {
        if (!cancelled) setShares(ids);
      })
      .catch(() => {
        if (!cancelled) setShares(null);
      });

    colonyApi
      .getColonies()
      .then((list) => {
        if (!cancelled && Array.isArray(list)) setColonies(list);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [noteId]);

  const submitComment = async () => {
    const content = draft.trim();
    if (!content || isSending) return;

    setIsSending(true);

    try {
      const comment = await meetingNotesApi.addComment(noteId, content, currentUser.name);
      setComments((prev) => [...prev, comment]);
      setDraft('');
    } catch {
      toast.error(t('Gagal mengirim komentar.'));
    } finally {
      setIsSending(false);
    }
  };

  const removeComment = async (id: string) => {
    try {
      await meetingNotesApi.deleteComment(noteId, id);
      setComments((prev) => prev.filter((comment) => comment.id !== id));
    } catch {
      toast.error(t('Gagal menghapus komentar.'));
    }
  };

  const shareTo = async (colonyId: string, role = 'view') => {
    if (!colonyId || isSharing) return;

    setIsSharing(true);

    try {
      await meetingNotesApi.share(noteId, colonyId, role);
      setShares((prev) => [
        ...(prev || []).filter((entry) => entry.colonyId !== colonyId),
        { colonyId, role },
      ]);
      toast.success(t('Catatan dibagikan ke colony.'));
    } catch {
      toast.error(t('Gagal membagikan catatan.'));
    } finally {
      setIsSharing(false);
    }
  };

  const changeRole = async (colonyId: string, role: string) => {
    try {
      await meetingNotesApi.share(noteId, colonyId, role);
      setShares((prev) =>
        (prev || []).map((entry) => (entry.colonyId === colonyId ? { ...entry, role } : entry)),
      );
    } catch {
      toast.error(t('Gagal mengubah izin.'));
    }
  };

  const unshareFrom = async (colonyId: string) => {
    try {
      await meetingNotesApi.unshare(noteId, colonyId);
      setShares((prev) => (prev || []).filter((entry) => entry.colonyId !== colonyId));
    } catch {
      toast.error(t('Gagal menghentikan berbagi.'));
    }
  };

  const colonyName = (id: string) => colonies.find((colony) => colony.id === id)?.name || id;

  return (
    <div className="space-y-6">
      {shares && (
        <section className="overflow-hidden rounded-xl border border-border/60 bg-card">
          <div className="flex items-center gap-2 border-b border-border/60 px-4 py-3">
            <Share2 className="size-3.5 text-muted-foreground" />
            <h3 className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t('Bagikan')}
            </h3>
          </div>
          <div className="space-y-2 p-3">
            <div className="flex flex-wrap gap-1.5">
              {shares.length === 0 && (
                <span className="text-2xs text-muted-foreground">
                  {t('Belum dibagikan ke colony mana pun.')}
                </span>
              )}
              {shares.map((entry) => (
                <span
                  key={entry.colonyId}
                  className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/40 py-0.5 pl-2 pr-1 text-2xs font-semibold text-foreground"
                >
                  <span className="max-w-[120px] truncate">{colonyName(entry.colonyId)}</span>
                  <select
                    value={entry.role}
                    onChange={(event) => void changeRole(entry.colonyId, event.target.value)}
                    className="cursor-pointer bg-transparent text-2xs text-muted-foreground outline-none"
                    aria-label={t('Izin')}
                  >
                    <option value="view">{t('Lihat')}</option>
                    <option value="comment">{t('Beri komentar')}</option>
                    <option value="edit">{t('Edit')}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void unshareFrom(entry.colonyId)}
                    className="text-muted-foreground transition-colors hover:text-destructive cursor-pointer"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
            </div>
            <select
              value=""
              disabled={isSharing}
              onChange={(event) => {
                void shareTo(event.target.value);
                event.currentTarget.value = '';
              }}
              className="h-8 w-full rounded-md border border-border bg-input px-2 text-xs text-foreground cursor-pointer"
            >
              <option value="">{t('Bagikan ke colony...')}</option>
              {colonies
                .filter((colony) => !(shares || []).some((entry) => entry.colonyId === colony.id))
                .map((colony) => (
                  <option key={colony.id} value={colony.id}>
                    {colony.name}
                  </option>
                ))}
            </select>
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-border/60 bg-card">
        <div className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
          <h3 className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('Komentar')}
          </h3>
          <span className="text-2xs text-muted-foreground">{comments.length}</span>
        </div>
        <div className="space-y-3 p-3">
          {comments.length === 0 ? (
            <p className="text-2xs text-muted-foreground">{t('Belum ada komentar.')}</p>
          ) : (
            <ul className="space-y-2.5">
              {comments.map((comment) => (
                <li key={comment.id} className="group flex items-start gap-2">
                  <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-3xs font-bold text-foreground">
                    {(comment.userName || '?').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-1.5">
                      <span className="truncate text-xs font-semibold text-foreground">
                        {comment.userName || t('Pengguna')}
                      </span>
                      <span className="shrink-0 text-3xs text-muted-foreground">
                        {new Date(comment.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-xs text-muted-foreground">
                      {comment.content}
                    </p>
                  </div>
                  {comment.userId === currentUser.id && (
                    <button
                      type="button"
                      onClick={() => void removeComment(comment.id)}
                      className="rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-end gap-1.5">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void submitComment();
                }
              }}
              placeholder={t('Tulis komentar...')}
              rows={1}
              className="min-h-8 flex-1 resize-none rounded-md border border-border bg-input px-2 py-1.5 text-xs text-foreground outline-none placeholder:text-muted-foreground/60"
            />
            <Button
              size="sm"
              disabled={!draft.trim() || isSending}
              onClick={() => void submitComment()}
              className="h-8 text-xs cursor-pointer"
            >
              <Send className="size-3.5" />
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
