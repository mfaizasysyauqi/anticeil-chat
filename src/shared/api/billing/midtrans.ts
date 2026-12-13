export const DEFAULT_MIDTRANS_CLIENT_KEY =
  (import.meta.env.VITE_MIDTRANS_CLIENT_KEY as string) ||
  ((import.meta.env as Record<string, string | undefined>).AP_MIDTRANS_CLIENT_KEY as string) ||
  '';

export const isMidtransProduction = (): boolean =>
  import.meta.env.VITE_MIDTRANS_IS_PRODUCTION === 'true' ||
  (import.meta.env as Record<string, string | undefined>).AP_MIDTRANS_IS_PRODUCTION === 'true';

export interface SnapCallbacks {
  onSuccess?: (result?: unknown) => void;
  onPending?: (result?: unknown) => void;
  onError?: (result?: unknown) => void;
  onClose?: () => void;
}

export interface SnapClient {
  pay: (token: string, callbacks?: SnapCallbacks) => void;
}

export const getSnap = (): SnapClient | null =>
  (window as Window & { snap?: SnapClient }).snap ?? null;

export const loadMidtransSnap = (clientKey?: string, isProduction?: boolean): Promise<void> => {
  return new Promise((resolve) => {
    if (getSnap()) {
      resolve();
      return;
    }
    const resolvedKey = clientKey || DEFAULT_MIDTRANS_CLIENT_KEY;
    const isProd = isProduction ?? isMidtransProduction();
    const src = isProd
      ? 'https://app.midtrans.com/snap/snap.js'
      : 'https://app.sandbox.midtrans.com/snap/snap.js';
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.setAttribute('data-client-key', resolvedKey);
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });
};
