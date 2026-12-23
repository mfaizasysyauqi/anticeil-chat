import { api } from '@/core/network/api';
import type { MeetingNote } from '@/features/notetaker/domain/entities/meeting-note';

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
};
