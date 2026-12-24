import { gamesAppsApi, type LiveActivityPresence } from '@/shared/api/user-settings/games-apps-api';

type ActivityPayload = Omit<LiveActivityPresence, 'startedAt'>;

const owners = new Map<string, ActivityPayload>();
let heartbeat: number | null = null;
let lastSynced: string | null = null;

function sync(): void {
  const values = Array.from(owners.values());
  const latest = values.length > 0 ? values[values.length - 1] : null;
  const serialized = latest ? JSON.stringify(latest) : null;
  if (serialized === lastSynced) return;
  lastSynced = serialized;
  if (latest) {
    void gamesAppsApi.setActiveActivity(latest);
  } else {
    void gamesAppsApi.clearActiveActivity();
  }
}

function ensureHeartbeat(): void {
  if (heartbeat !== null || typeof window === 'undefined') return;
  heartbeat = window.setInterval(() => {
    if (owners.size > 0) void gamesAppsApi.touchActiveActivity();
  }, 60_000);
}

export function claimActivity(owner: string, activity: ActivityPayload): void {
  owners.set(owner, activity);
  ensureHeartbeat();
  sync();
}

export function releaseActivity(owner: string): void {
  if (!owners.delete(owner)) return;
  if (owners.size === 0 && heartbeat !== null) {
    window.clearInterval(heartbeat);
    heartbeat = null;
  }
  sync();
}
