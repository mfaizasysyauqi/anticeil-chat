const BROADCAST_CHANNEL = 'anticeil_mcp_oauth';
const POPUP_NAME = 'anticeil-mcp-oauth';
const TIMEOUT_MS = 3 * 60 * 1000;
const CLOSE_GRACE_MS = 1200;

export interface McpOAuthResult {
  serverId?: string;
  name?: string;
}

interface McpOAuthMessage {
  type?: string;
  serverId?: string;
  name?: string;
  error?: string;
}

export function openMcpOAuthPopup(authorizeUrl: string): Promise<McpOAuthResult> {
  const popup = window.open(authorizeUrl, POPUP_NAME, 'width=560,height=720');
  if (!popup) {
    return Promise.reject(
      new Error('Popup browser diblokir. Izinkan popup untuk melanjutkan OAuth.'),
    );
  }

  return new Promise<McpOAuthResult>((resolve, reject) => {
    let settled = false;
    let channel: BroadcastChannel | null = null;
    let pollTimer = 0;
    let graceTimer = 0;
    let timeoutTimer = 0;

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      if (channel) {
        try {
          channel.close();
        } catch {
          channel = null;
        }
      }
      window.clearInterval(pollTimer);
      window.clearTimeout(graceTimer);
      window.clearTimeout(timeoutTimer);
    };

    const finish = (action: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      action();
    };

    const handleMessage = (data: McpOAuthMessage | null) => {
      if (!data) return;
      if (data.type === 'ANTICEIL_MCP_OAUTH') {
        finish(() => resolve({ serverId: data.serverId, name: data.name }));
      } else if (data.type === 'ANTICEIL_MCP_OAUTH_ERROR') {
        finish(() => reject(new Error(data.error || 'OAuth MCP gagal.')));
      }
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      handleMessage(event.data as McpOAuthMessage | null);
    };

    window.addEventListener('message', onMessage);

    try {
      channel = new BroadcastChannel(BROADCAST_CHANNEL);
      channel.onmessage = (event) => handleMessage(event.data as McpOAuthMessage | null);
    } catch {
      channel = null;
    }

    pollTimer = window.setInterval(() => {
      if (!popup.closed || settled || graceTimer) return;
      graceTimer = window.setTimeout(() => {
        finish(() => reject(new Error('Jendela OAuth ditutup sebelum selesai.')));
      }, CLOSE_GRACE_MS);
    }, 600);

    timeoutTimer = window.setTimeout(() => {
      finish(() => reject(new Error('Waktu OAuth habis. Silakan coba lagi.')));
    }, TIMEOUT_MS);
  });
}
