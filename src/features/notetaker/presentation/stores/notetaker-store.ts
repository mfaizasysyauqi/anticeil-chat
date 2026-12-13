import { create } from 'zustand';

interface NotetakerState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

export const useNotetakerStore = create<NotetakerState>((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));

export function openNotetaker(): void {
  useNotetakerStore.getState().open();
}
