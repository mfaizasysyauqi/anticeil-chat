import { api } from '@/core/network/api';
import type { MeetingNote } from '@/features/notetaker/domain/entities/meeting-note';

export interface NoteCommentDto {
  id: string;
  noteId: string;
  userId: string;
  userName: string;
  content: string;
  createdAt: string;
}

export interface NoteShareDto {
  colonyId: string;
  role: string;
}

export const meetingNotesApi = {
  list: async (): Promise<MeetingNote[]> => {
    const res = await api.request<{ success: boolean; notes: MeetingNote[] }>(
      'GET',
      '/v1/users/me/meeting-notes',
    );
    return Array.isArray(res?.notes) ? res.notes : [];
  },

  upsert: async (note: MeetingNote): Promise<MeetingNote> => {
    const res = await api.request<{ success: boolean; note: MeetingNote }>(
      'POST',
      '/v1/users/me/meeting-notes',
      note,
    );
    return res.note;
  },

  get: async (id: string): Promise<MeetingNote> => {
    const res = await api.request<{ success: boolean; note: MeetingNote }>(
      'GET',
      `/v1/users/me/meeting-notes/${encodeURIComponent(id)}`,
    );
    return res.note;
  },

  remove: async (id: string): Promise<void> => {
    await api.request('DELETE', `/v1/users/me/meeting-notes/${encodeURIComponent(id)}`);
  },

  listComments: async (id: string): Promise<NoteCommentDto[]> => {
    const res = await api.request<{ success: boolean; comments: NoteCommentDto[] }>(
      'GET',
      `/v1/users/me/meeting-notes/${encodeURIComponent(id)}/comments`,
    );
    return Array.isArray(res?.comments) ? res.comments : [];
  },

  addComment: async (id: string, content: string, userName: string): Promise<NoteCommentDto> => {
    const res = await api.request<{ success: boolean; comment: NoteCommentDto }>(
      'POST',
      `/v1/users/me/meeting-notes/${encodeURIComponent(id)}/comments`,
      { content, userName },
    );
    return res.comment;
  },

  updateComment: async (
    id: string,
    commentId: string,
    content: string,
  ): Promise<NoteCommentDto> => {
    const res = await api.request<{ success: boolean; comment: NoteCommentDto }>(
      'PUT',
      `/v1/users/me/meeting-notes/${encodeURIComponent(id)}/comments/${encodeURIComponent(commentId)}`,
      { content },
    );
    return res.comment;
  },

  deleteComment: async (id: string, commentId: string): Promise<void> => {
    await api.request(
      'DELETE',
      `/v1/users/me/meeting-notes/${encodeURIComponent(id)}/comments/${encodeURIComponent(commentId)}`,
    );
  },

  listShares: async (id: string): Promise<NoteShareDto[]> => {
    const res = await api.request<{ success: boolean; shares: NoteShareDto[] }>(
      'GET',
      `/v1/users/me/meeting-notes/${encodeURIComponent(id)}/shares`,
    );
    return Array.isArray(res?.shares) ? res.shares : [];
  },

  share: async (id: string, colonyId: string, role: string): Promise<void> => {
    await api.request('POST', `/v1/users/me/meeting-notes/${encodeURIComponent(id)}/share`, {
      colonyId,
      role,
    });
  },

  unshare: async (id: string, colonyId: string): Promise<void> => {
    await api.request(
      'DELETE',
      `/v1/users/me/meeting-notes/${encodeURIComponent(id)}/share/${encodeURIComponent(colonyId)}`,
    );
  },
};
