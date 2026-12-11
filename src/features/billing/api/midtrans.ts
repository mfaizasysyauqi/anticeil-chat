export const DEFAULT_MIDTRANS_CLIENT_KEY =
  (import.meta.env.VITE_MIDTRANS_CLIENT_KEY as string) ||
  ((import.meta.env as any).AP_MIDTRANS_CLIENT_KEY as string) ||
  'Mid-client-yRBpRaqmL0lFDRLN';

export const loadMidtransSnap = (clientKey?: string, isProduction?: boolean): Promise<void> => {
  return new Promise((resolve) => {
    if ((window as any).snap) {
      resolve();
      return;
    }
    const resolvedKey = clientKey || DEFAULT_MIDTRANS_CLIENT_KEY;
    const isProd =
      isProduction ??
      (import.meta.env.VITE_MIDTRANS_IS_PRODUCTION === 'true' ||
        (import.meta.env as any).AP_MIDTRANS_IS_PRODUCTION === 'true');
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
