import { create } from 'zustand';

interface NotetakerState {
  isOpen: boolean;
  selectedMeetingId: string | null;
  isRecordOpen: boolean;
  open: () => void;
  close: () => void;
  selectMeeting: (id: string | null) => void;
  openRecordPanel: () => void;
  clearPendingAction: () => void;
}

export const useNotetakerStore = create<NotetakerState>((set) => ({
  isOpen: false,
  selectedMeetingId: null,
  isRecordOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  selectMeeting: (id) => set({ selectedMeetingId: id, isRecordOpen: false }),
  openRecordPanel: () => set({ isRecordOpen: true, selectedMeetingId: null }),
  clearPendingAction: () => set({ selectedMeetingId: null, isRecordOpen: false }),
}));

export function openNotetaker(): void {
  useNotetakerStore.getState().open();
}
