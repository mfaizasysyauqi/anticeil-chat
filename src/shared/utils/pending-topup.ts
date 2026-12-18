const PENDING_TOPUP_KEY = 'anticeil_pending_topup_order';
const PENDING_TOPUP_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface PendingTopup {
  orderId: string;
  redirectUrl?: string;
  createdAt: number;
}

function save(pending: { orderId: string; redirectUrl?: string }): void {
  try {
    localStorage.setItem(
      PENDING_TOPUP_KEY,
      JSON.stringify({ ...pending, createdAt: Date.now() } satisfies PendingTopup),
    );
  } catch {}
}

function read(): PendingTopup | null {
  try {
    const raw = localStorage.getItem(PENDING_TOPUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingTopup>;
    if (!parsed || typeof parsed.orderId !== 'string' || parsed.orderId === '') return null;
    if (!parsed.createdAt || Date.now() - parsed.createdAt > PENDING_TOPUP_MAX_AGE_MS) {
      clear();
      return null;
    }
    return { orderId: parsed.orderId, redirectUrl: parsed.redirectUrl, createdAt: parsed.createdAt };
  } catch {
    return null;
  }
}

function clear(): void {
  try {
    localStorage.removeItem(PENDING_TOPUP_KEY);
  } catch {}
}

export const pendingTopup = { save, read, clear };
