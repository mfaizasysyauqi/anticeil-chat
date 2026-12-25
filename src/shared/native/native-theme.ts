interface AnticeilNativeThemeBridge {
  setBars: (color: string, lightIcons: boolean) => void;
}

declare global {
  interface Window {
    AnticeilNativeTheme?: AnticeilNativeThemeBridge;
  }
}

const FALLBACK_COLOR = '#09090b';

function resolveHexColor(color: string): string {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return FALLBACK_COLOR;

  ctx.fillStyle = FALLBACK_COLOR;
  ctx.fillStyle = color;
  const resolved = String(ctx.fillStyle);

  return /^#[0-9a-f]{6}$/i.test(resolved) ? resolved : FALLBACK_COLOR;
}

export function syncNativeThemeBars(): void {
  if (typeof window === 'undefined') return;
  const bridge = window.AnticeilNativeTheme;
  if (!bridge) return;

  const styles = getComputedStyle(document.documentElement);
  const background = resolveHexColor(
    styles.getPropertyValue('--background').trim() || FALLBACK_COLOR,
  );
  const isLight = document.documentElement.classList.contains('light');

  try {
    bridge.setBars(background, isLight);
  } catch {}
}

export function installNativeThemeSync(): void {
  if (typeof window === 'undefined' || !window.AnticeilNativeTheme) return;

  syncNativeThemeBars();

  const observer = new MutationObserver(() => syncNativeThemeBars());
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'data-color-theme', 'style'],
  });
}
