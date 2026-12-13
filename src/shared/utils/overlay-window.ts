export const OVERLAY_WINDOW_QUERY_KEY = 'overlay';

export function isOverlayWindowMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    new URLSearchParams(window.location.search).get(OVERLAY_WINDOW_QUERY_KEY) === '1'
  );
}
