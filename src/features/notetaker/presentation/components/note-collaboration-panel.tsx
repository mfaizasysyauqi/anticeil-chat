import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Pencil, Send, Share2, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import { getSocket } from '@/core/providers/socket-provider';
import { ApiError } from '@/core/errors';
import { Button } from '@/shared/ui/button';
import { getCurrentAuthUser } from '@/shared/api/colonies/colonies-api-helpers';
import { flushMeetingNote } from '@/features/notetaker/data/repositories/notetaker-repository';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import {
  meetingNotesApi,
  type NoteCommentDto,
  type NoteShareDto,
} from '@/features/notetaker/data/services/meeting-notes-api';
import type { Colony } from '@/core/types';

function readCurrentUser(): { id: string; name: string } {
  const user = getCurrentAuthUser();
  return {
    id: typeof user?.id === 'string' ? user.id : '',
    name:
      (typeof user?.name === 'string' && user.name) ||
      (typeof user?.username === 'string' && user.username) ||
      (typeof user?.firstName === 'string' && user.firstName) ||
      'Pengguna',
  };
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.message) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [shares, setShares] = useState<NoteShareDto[] | null>(null);
  const [colonies, setColonies] = useState<Colony[]>([]);
  const [isSharing, setIsSharing] = useState(false);

  const loadComments = useCallback(async () => {
    try {
      await flushMeetingNote(noteId);
      setComments(await meetingNotesApi.listComments(noteId));
    } catch {}
  }, [noteId]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !noteId) return;

    const onCommentsUpdated = (payload: { noteId?: string }) => {
      if (!payload || payload.noteId !== noteId) return;
      void loadComments();
    };

    socket.on('NOTE_COMMENTS_UPDATED', onCommentsUpdated);
    return () => {
      socket.off('NOTE_COMMENTS_UPDATED', onCommentsUpdated);
    };
  }, [noteId, loadComments]);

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
      const synced = await flushMeetingNote(noteId);
      if (!synced) {
        throw new Error(
          t('Catatan belum tersinkron ke server. Coba lagi saat koneksi tersedia.'),
        );
      }
      const comment = await meetingNotesApi.addComment(noteId, content, currentUser.name);
      setComments((prev) => [...prev, comment]);
      setDraft('');
    } catch (error) {
      toast.error(errorMessage(error, t('Gagal mengirim komentar.')));
    } finally {
      setIsSending(false);
    }
  };

  const removeComment = async (id: string) => {
    try {
      await meetingNotesApi.deleteComment(noteId, id);
      setComments((prev) => prev.filter((comment) => comment.id !== id));
      if (editingId === id) setEditingId(null);
    } catch (error) {
      toast.error(errorMessage(error, t('Gagal menghapus komentar.')));
    }
  };

  const startEdit = (comment: NoteCommentDto) => {
    setEditingId(comment.id);
    setEditDraft(comment.content);
  };

  const saveEdit = async () => {
    const content = editDraft.trim();
    if (!editingId || !content || isSavingEdit) return;

    setIsSavingEdit(true);

    try {
      const updated = await meetingNotesApi.updateComment(noteId, editingId, content);
      setComments((prev) => prev.map((entry) => (entry.id === updated.id ? updated : entry)));
      setEditingId(null);
      setEditDraft('');
    } catch (error) {
      toast.error(errorMessage(error, t('Gagal menyimpan komentar.')));
    } finally {
      setIsSavingEdit(false);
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
    <div className="space-y-3">
      {shares && (
        <section className="overflow-hidden rounded-xl border border-border/60 bg-card">
          <div className="flex items-center gap-2 border-b border-border/60 px-3 py-2.5">
            <Share2 className="size-3.5 text-muted-foreground" />
            <h3 className="text-xs font-medium text-muted-foreground">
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
                  className="inline-flex h-6 items-center gap-1 rounded-md border border-border/70 bg-muted/40 pl-1.5 pr-0.5 text-2xs font-medium text-foreground"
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
        <div className="flex items-center justify-between gap-2 border-b border-border/60 px-3 py-2.5">
          <h3 className="text-xs font-medium text-muted-foreground">
            {t('Komentar')}
          </h3>
          <span className="text-2xs text-muted-foreground">{comments.length}</span>
        </div>
        <div className="space-y-3 p-3">
          {comments.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t('Belum ada komentar.')}</p>
          ) : (
            <ul className="space-y-2.5">
              {comments.map((comment) => (
                <li key={comment.id} className="group flex items-start gap-2">
                  <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-2xs font-medium text-foreground">
                    {(comment.userName || '?').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                      <span className="truncate text-xs font-medium text-foreground">
                        {comment.userName || t('Pengguna')}
                      </span>
                      <span className="shrink-0 text-2xs text-muted-foreground">
                        {new Date(comment.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {editingId === comment.id ? (
                      <div className="mt-1 space-y-1.5">
                        <textarea
                          value={editDraft}
                          onChange={(event) => setEditDraft(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' && !event.shiftKey) {
                              event.preventDefault();
                              void saveEdit();
                            }
                            if (event.key === 'Escape') setEditingId(null);
                          }}
                          rows={2}
                          autoFocus
                          className="w-full resize-none rounded-md border border-border/60 bg-input px-2 py-1.5 text-xs text-foreground outline-none placeholder:text-muted-foreground/50"
                        />
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            className="h-7 gap-1 text-2xs cursor-pointer"
                            disabled={!editDraft.trim() || isSavingEdit}
                            onClick={() => void saveEdit()}
                          >
                            <Check className="size-3" />
                            {t('Simpan')}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-2xs cursor-pointer"
                            onClick={() => setEditingId(null)}
                          >
                            {t('Batal')}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap break-words text-xs text-muted-foreground">
                        {comment.content}
                      </p>
                    )}
                  </div>
                  {comment.userId === currentUser.id && editingId !== comment.id && (
                    <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => startEdit(comment)}
                        title={t('Edit komentar')}
                        className="rounded p-1 text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
                      >
                        <Pencil className="size-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeComment(comment.id)}
                        title={t('Hapus komentar')}
                        className="rounded p-1 text-muted-foreground transition-colors hover:text-destructive cursor-pointer"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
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
              className="min-h-8 flex-1 resize-none rounded-md border border-border/60 bg-input px-2 py-1.5 text-xs text-foreground outline-none placeholder:text-muted-foreground/50"
            />
            <Button
              size="sm"
              disabled={!draft.trim() || isSending}
              loading={isSending}
              onClick={() => void submitComment()}
              className="h-8 text-xs cursor-pointer"
            >
              {!isSending && <Send className="size-3.5" />}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
