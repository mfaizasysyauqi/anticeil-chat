import { Capacitor } from '@capacitor/core';

let memoryToken: string | null = null;

export function setMemoryToken(token: string | null): void {
  memoryToken = token;
}

export function clearMemoryToken(): void {
  memoryToken = null;
}

export function getAuthToken(): string | null {
  if (memoryToken) return memoryToken;
  if (typeof localStorage === 'undefined') return null;
  return localStorage.getItem('token') || localStorage.getItem('ap_token');
}

export function hasSessionHint(): boolean {
  if (typeof window === 'undefined') return false;
  if (getAuthToken()) return true;
  return document.cookie.split('; ').some((entry) => entry.startsWith('anticeil_csrf='));
}

export function persistAuthToken(token: string): void {
  if (!token) return;
  setMemoryToken(token);

  try {
    if (isPersistentNativeRuntime()) {
      localStorage.setItem('token', token);
      localStorage.setItem('ap_token', token);
    } else {
      localStorage.removeItem('token');
      localStorage.removeItem('ap_token');
    }
  } catch {}
}

export function cleanupLegacyTokenStorage(): void {
  if (typeof localStorage === 'undefined' || isPersistentNativeRuntime()) return;

  try {
    localStorage.removeItem('token');
    localStorage.removeItem('ap_token');
  } catch {}
}

function isPersistentNativeRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  if (Capacitor.isNativePlatform()) return true;
  const w = window as typeof window & { __TAURI_INTERNALS__?: unknown; __TAURI__?: unknown };
  return Boolean(w.__TAURI_INTERNALS__ || w.__TAURI__);
}
