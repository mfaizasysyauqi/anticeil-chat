import { useEffect, useState } from 'react';

export const OPEN_WIDGETS_STORAGE_KEY = 'anticeil_overlay_open_widgets';

const DEFAULT_OPEN_WIDGETS: Record<string, boolean> = { voice: true };

export function readOpenWidgets(): Record<string, boolean> {
  if (typeof window === 'undefined') return { ...DEFAULT_OPEN_WIDGETS };
  try {
    const raw = window.localStorage.getItem(OPEN_WIDGETS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_OPEN_WIDGETS };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_OPEN_WIDGETS };
    const entries = Object.entries(parsed).filter(
      (entry): entry is [string, boolean] => typeof entry[1] === 'boolean',
    );
    return entries.length > 0 ? Object.fromEntries(entries) : { ...DEFAULT_OPEN_WIDGETS };
  } catch {
    return { ...DEFAULT_OPEN_WIDGETS };
  }
}

export function useOverlayOpenWidgets() {
  const [openWidgets, setOpenWidgets] =
    useState<Record<string, boolean>>(readOpenWidgets);

  useEffect(() => {
    try {
      window.localStorage.setItem(OPEN_WIDGETS_STORAGE_KEY, JSON.stringify(openWidgets));
    } catch {}
  }, [openWidgets]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== OPEN_WIDGETS_STORAGE_KEY) return;
      setOpenWidgets(readOpenWidgets());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const toggleWidget = (id: string) => {
    setOpenWidgets((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return { openWidgets, toggleWidget };
}
