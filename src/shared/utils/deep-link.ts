const DEEP_LINK_STORAGE_KEY = 'anticeil_deep_link';
const DEEP_LINK_PARAMS = ['app', 'activity'];

function restoreDeepLinkParams(): void {
  if (typeof window === 'undefined') return;

  let saved: string | null = null;
  try {
    saved = window.sessionStorage.getItem(DEEP_LINK_STORAGE_KEY);
    window.sessionStorage.removeItem(DEEP_LINK_STORAGE_KEY);
  } catch {
    return;
  }
  if (!saved) return;

  const url = new URL(window.location.href);
  const savedParams = new URLSearchParams(saved);
  let changed = false;

  DEEP_LINK_PARAMS.forEach((param) => {
    const value = savedParams.get(param);
    if (value && !url.searchParams.has(param)) {
      url.searchParams.set(param, value);
      changed = true;
    }
  });

  if (changed) {
    window.history.replaceState(window.history.state, '', url.toString());
  }
}

export const deepLink = { restoreParams: restoreDeepLinkParams };
