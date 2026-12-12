import { api } from '@/core/network/api';

export interface GitHubConnectorStatus {
  configured: boolean;
  connected: boolean;
  login?: string | null;
  name?: string | null;
  avatarUrl?: string | null;
  profileUrl?: string | null;
}

export function getActiveUserId(explicitUserId?: string): string {
  if (explicitUserId && explicitUserId !== 'me' && explicitUserId !== 'default-user') {
    return explicitUserId;
  }
  try {
    const rawUser = localStorage.getItem('anticeil_current_user');
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.id) return String(parsed.id);
    }
    const token = localStorage.getItem('token') || localStorage.getItem('ap_token');
    if (token) {
      const parts = token.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
        if (payload?.id || payload?.sub) return String(payload.id || payload.sub);
      }
    }
  } catch {}
  return 'default-user';
}

export async function getGitHubConnectorStatus(_explicitUserId?: string): Promise<GitHubConnectorStatus> {
  const res = await api.get<GitHubConnectorStatus>('/v1/connectors/github/status');
  return {
    configured: Boolean(res?.configured),
    connected: Boolean(res?.connected),
    login: res?.login || null,
    name: res?.name || null,
    avatarUrl: res?.avatarUrl || null,
    profileUrl: res?.profileUrl || null,
  };
}

export async function disconnectGitHubOAuth(_explicitUserId?: string): Promise<void> {
  await api.delete('/v1/connectors/github');
}

export async function connectGitHubWithOAuth(explicitUserId?: string): Promise<GitHubConnectorStatus> {
  const userId = getActiveUserId(explicitUserId);
  const current = await getGitHubConnectorStatus(userId);

  if (current.connected && current.login) {
    return current;
  }

  if (!current.configured) {
    throw new Error('GitHub OAuth belum dikonfigurasi di server.');
  }

  const initRes = await api.post<{ authorizeUrl?: string; ticket?: string }>(
    '/v1/connectors/github/authorize-init',
    { origin: window.location.origin }
  );
  const authUrl =
    initRes?.authorizeUrl ||
    (initRes?.ticket ? `/api/v1/connectors/github/authorize?ticket=${encodeURIComponent(initRes.ticket)}` : '');
  if (!authUrl) {
    throw new Error('Gagal memulai autentikasi GitHub OAuth.');
  }
  const popup = window.open(authUrl, 'anticeil-github-oauth', 'width=600,height=720');
  if (!popup) {
    throw new Error('Popup browser diblokir. Izinkan popup untuk melanjutkan login GitHub OAuth.');
  }

  return new Promise<GitHubConnectorStatus>((resolve, reject) => {
    let settled = false;
    let channel: BroadcastChannel | null = null;

    const cleanup = () => {
      window.removeEventListener('message', onPayload);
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
        const verified = await getGitHubConnectorStatus(userId);
        if (verified.connected) {
          settled = true;
          cleanup();
          resolve(verified);
          return;
        }
      } catch {}
      settled = true;
      cleanup();
      reject(new Error('Autentikasi GitHub OAuth dibatalkan atau belum selesai.'));
    };

    const handleEventData = (data: any) => {
      if (!data || settled) return;
      if (data.type === 'ANTICEIL_GITHUB_CONNECTED') {
        settled = true;
        cleanup();
        resolve({
          configured: true,
          connected: true,
          login: data.login || null,
          name: data.name || data.login || null,
          avatarUrl: data.avatarUrl || null,
          profileUrl: data.profileUrl || (data.login ? `https://github.com/${data.login}` : null),
        });
      } else if (data.type === 'ANTICEIL_GITHUB_ERROR') {
        settled = true;
        cleanup();
        reject(new Error(data.error || 'Gagal menghubungkan GitHub via OAuth.'));
      }
    };

    const onPayload = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      handleEventData(ev.data);
    };
    window.addEventListener('message', onPayload);

    try {
      channel = new BroadcastChannel('anticeil_github_oauth');
      channel.onmessage = (ev) => handleEventData(ev.data);
    } catch {}

    const pollTimer = window.setInterval(() => {
      if (popup.closed && !settled) {
        void verifyAndResolve();
      }
    }, 600);

    const timeoutTimer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error('Waktu login GitHub OAuth habis. Silakan coba lagi.'));
      }
    }, 3 * 60 * 1000);
  });
}
