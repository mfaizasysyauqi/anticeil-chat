import { api } from '@/core/network/api';

export type CreatorOAuthProvider =
  | 'twitch'
  | 'youtube'
  | 'gmail'
  | 'drive'
  | 'calendar'
  | 'notion';

const CREATOR_OAUTH_PROVIDERS: readonly string[] = [
  'twitch',
  'youtube',
  'gmail',
  'drive',
  'calendar',
  'notion',
];

export function isCreatorOAuthProvider(value: string): value is CreatorOAuthProvider {
  return CREATOR_OAUTH_PROVIDERS.includes(value);
}

export interface CreatorConnectorStatus {
  provider: CreatorOAuthProvider;
  configured: boolean;
  connected: boolean;
  accountName: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  profileUrl: string | null;
  accountId: string | null;
  scope: string | null;
}

interface CreatorOAuthEventPayload {
  type?: string;
  provider?: string;
  login?: string;
  name?: string;
  avatarUrl?: string | null;
  profileUrl?: string | null;
  error?: string;
}

const BROADCAST_CHANNEL = 'anticeil_creator_oauth';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isCreatorOAuthEvent(value: unknown): value is CreatorOAuthEventPayload {
  return isRecord(value) && typeof value.type === 'string';
}

export function creatorProviderLabel(provider: CreatorOAuthProvider): string {
  switch (provider) {
    case 'twitch':
      return 'Twitch';
    case 'youtube':
      return 'YouTube';
    case 'gmail':
      return 'Gmail';
    case 'drive':
      return 'Google Drive';
    case 'calendar':
      return 'Google Calendar';
    case 'notion':
      return 'Notion';
  }
}

export async function getCreatorConnectorStatus(
  provider: CreatorOAuthProvider,
): Promise<CreatorConnectorStatus> {
  const res = await api.get<Partial<CreatorConnectorStatus>>(
    `/v1/connectors/creator/${provider}/status`,
  );

  return {
    provider,
    configured: Boolean(res?.configured),
    connected: Boolean(res?.connected),
    accountName: res?.accountName ?? null,
    displayName: res?.displayName ?? null,
    avatarUrl: res?.avatarUrl ?? null,
    profileUrl: res?.profileUrl ?? null,
    accountId: res?.accountId ?? null,
    scope: res?.scope ?? null,
  };
}

export async function disconnectCreatorPlatform(provider: CreatorOAuthProvider): Promise<void> {
  await api.delete(`/v1/connectors/creator/${provider}`);
}

export async function connectCreatorWithOAuth(
  provider: CreatorOAuthProvider,
): Promise<CreatorConnectorStatus> {
  const current = await getCreatorConnectorStatus(provider);

  if (current.connected) {
    return current;
  }

  if (!current.configured) {
    throw new Error(`${creatorProviderLabel(provider)} OAuth belum dikonfigurasi di server.`);
  }

  const initRes = await api.post<{ authorizeUrl?: string; ticket?: string }>(
    `/v1/connectors/creator/${provider}/authorize-init`,
    { origin: window.location.origin },
  );

  const authUrl =
    initRes?.authorizeUrl ||
    (initRes?.ticket
      ? `/api/v1/connectors/creator/${provider}/authorize?ticket=${encodeURIComponent(initRes.ticket)}`
      : '');

  if (!authUrl) {
    throw new Error(`Gagal memulai autentikasi ${creatorProviderLabel(provider)} OAuth.`);
  }

  const popup = window.open(
    authUrl,
    `anticeil-${provider}-oauth`,
    'width=600,height=720',
  );

  if (!popup) {
    throw new Error(
      `Popup browser diblokir. Izinkan popup untuk melanjutkan login ${creatorProviderLabel(provider)} OAuth.`,
    );
  }

  return new Promise<CreatorConnectorStatus>((resolve, reject) => {
    let settled = false;
    let channel: BroadcastChannel | null = null;

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      if (channel) {
        try {
          channel.close();
        } catch {}
      }
      clearInterval(pollTimer);
      clearTimeout(timeoutTimer);
    };

    const verifyAndResolve = async () => {
      if (settled) return;
      try {
        const verified = await getCreatorConnectorStatus(provider);
        if (verified.connected) {
          settled = true;
          cleanup();
          resolve(verified);
          return;
        }
      } catch {}
      settled = true;
      cleanup();
      reject(new Error(`Autentikasi ${creatorProviderLabel(provider)} OAuth dibatalkan atau belum selesai.`));
    };

    const handleEventData = (data: unknown) => {
      if (!isCreatorOAuthEvent(data) || settled) return;
      if (data.provider && data.provider !== provider) return;

      if (data.type === 'ANTICEIL_CREATOR_CONNECTED') {
        settled = true;
        cleanup();
        resolve({
          provider,
          configured: true,
          connected: true,
          accountName: data.login ?? null,
          displayName: data.name ?? data.login ?? null,
          avatarUrl: data.avatarUrl ?? null,
          profileUrl: data.profileUrl ?? null,
          accountId: null,
          scope: null,
        });
      } else if (data.type === 'ANTICEIL_CREATOR_ERROR') {
        settled = true;
        cleanup();
        reject(new Error(data.error || `Gagal menghubungkan ${creatorProviderLabel(provider)} via OAuth.`));
      }
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      handleEventData(event.data);
    };
    window.addEventListener('message', onMessage);

    try {
      channel = new BroadcastChannel(BROADCAST_CHANNEL);
      channel.onmessage = (event: MessageEvent) => handleEventData(event.data);
    } catch {}

    const pollTimer = window.setInterval(() => {
      if (popup.closed && !settled) {
        verifyAndResolve().catch(() => undefined);
      }
    }, 600);

    const timeoutTimer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error(`Waktu login ${creatorProviderLabel(provider)} OAuth habis. Silakan coba lagi.`));
      }
    }, 3 * 60 * 1000);
  });
}
