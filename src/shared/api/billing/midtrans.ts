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

const SNAP_LOAD_TIMEOUT_MS = 8000;

let snapLoadPromise: Promise<void> | null = null;

export const loadMidtransSnap = (clientKey?: string, isProduction?: boolean): Promise<void> => {
  if (getSnap()) return Promise.resolve();
  if (snapLoadPromise) return snapLoadPromise;

  const resolvedKey = clientKey || DEFAULT_MIDTRANS_CLIENT_KEY;
  const isProd = isProduction ?? isMidtransProduction();
  const src = isProd
    ? 'https://app.midtrans.com/snap/snap.js'
    : 'https://app.sandbox.midtrans.com/snap/snap.js';

  snapLoadPromise = new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, SNAP_LOAD_TIMEOUT_MS);

    document.querySelector(`script[src="${src}"]`)?.remove();

    const script = document.createElement('script');
    script.src = src;
    script.setAttribute('data-client-key', resolvedKey);
    script.onload = finish;
    script.onerror = finish;
    document.head.appendChild(script);
  }).then(() => {
    snapLoadPromise = null;
  });

  return snapLoadPromise;
};
