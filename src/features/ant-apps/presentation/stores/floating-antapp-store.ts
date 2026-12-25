import { create } from 'zustand';
import type { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';

export type FloatingAntAppMode = 'window' | 'minimized';

interface FloatingAntAppState {
  app: AntAppDefinition | null;
  mode: FloatingAntAppMode;
  position: { x: number; y: number } | null;
  restoreHref: string | null;
  pendingRestore: AntAppDefinition | null;
  floatRequest: string | null;
  open: (app: AntAppDefinition, options?: { mode?: FloatingAntAppMode; restoreHref?: string }) => void;
  setMode: (mode: FloatingAntAppMode) => void;
  setPosition: (position: { x: number; y: number }) => void;
  requestRestore: (app: AntAppDefinition) => void;
  consumeRestore: () => AntAppDefinition | null;
  requestFloat: (appId: string) => void;
  consumeFloatRequest: (appId: string) => boolean;
  close: () => void;
}

export const useFloatingAntAppStore = create<FloatingAntAppState>((set, get) => ({
  app: null,
  mode: 'window',
  position: null,
  restoreHref: null,
  pendingRestore: null,
  floatRequest: null,
  open: (app, options) =>
    set({
      app,
      mode: options?.mode ?? 'window',
      position: null,
      restoreHref: options?.restoreHref ?? null,
    }),
  setMode: (mode) => set({ mode }),
  setPosition: (position) => set({ position }),
  requestRestore: (app) => set({ pendingRestore: app }),
  consumeRestore: () => {
    const pending = get().pendingRestore;
    if (pending) set({ pendingRestore: null });
    return pending;
  },
  requestFloat: (appId) => set({ floatRequest: appId }),
  consumeFloatRequest: (appId) => {
    if (get().floatRequest !== appId) return false;
    set({ floatRequest: null });
    return true;
  },
  close: () => set({ app: null, position: null, restoreHref: null }),
}));

export function openFloatingAntApp(
  app: AntAppDefinition,
  mode: FloatingAntAppMode = 'window',
  restoreHref?: string,
): void {
  useFloatingAntAppStore.getState().open(app, { mode, restoreHref });
}

export function restoreFloatingAntApp(): string | null {
  const state = useFloatingAntAppStore.getState();
  const href = state.restoreHref;
  if (state.app) state.requestRestore(state.app);
  state.close();
  return href;
}
