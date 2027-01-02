import { toast } from 'sonner';
import { api } from '@/core/network/api';
import { persistAuthToken } from '@/core/network/auth-token';

interface HandoffSession {
  token?: string;
}

interface DeepLinkBridgeWindow {
  __anticeilDeepLinkReady?: boolean;
  __anticeilPendingDeepLink?: string;
}

const AUTH_SCHEME = 'anticeil:';
const AUTH_HOST = 'auth';

let installed = false;
const handledHandoffs = new Set<string>();

export function installNativeDeepLinkHandler(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  const bridgeWindow = window as unknown as DeepLinkBridgeWindow;
  bridgeWindow.__anticeilDeepLinkReady = true;

  const redeem = async (handoff: string) => {
    if (handledHandoffs.has(handoff)) return;
    handledHandoffs.add(handoff);
    try {
      const session = await api.request<HandoffSession>('POST', '/v1/authn/native-handoff', {
        code: handoff,
      });

      if (session?.token) {
        persistAuthToken(session.token);
        window.location.replace(import.meta.env.BASE_URL || '/');
      }
    } catch (err: any) {
      handledHandoffs.delete(handoff);
      toast.error(err?.message || 'Gagal menyelesaikan login.');
    }
  };

  const handle = (rawUrl: string) => {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== AUTH_SCHEME || parsed.hostname !== AUTH_HOST) return;
      const handoff = parsed.searchParams.get('handoff');
      if (!handoff) return;
      void redeem(handoff);
    } catch {}
  };

  window.addEventListener('anticeil_deeplink', (event) => {
    const detail = (event as CustomEvent<string>).detail;
    if (typeof detail === 'string') handle(detail);
  });

  if (typeof bridgeWindow.__anticeilPendingDeepLink === 'string') {
    handle(bridgeWindow.__anticeilPendingDeepLink);
    delete bridgeWindow.__anticeilPendingDeepLink;
  }
}
