import { mixHex, resolveCssVarHex } from '@/shared/utils/color';

export function getIframeThemeColors() {
  const appBg = resolveCssVarHex('--background');
  const bg = resolveCssVarHex('--surface-elevated');
  const cardBg = resolveCssVarHex('--card');
  const secondary = resolveCssVarHex('--secondary');
  const muted = resolveCssVarHex('--muted');
  const checker = resolveCssVarHex('--accent');
  const border = resolveCssVarHex('--border');
  const fg = resolveCssVarHex('--foreground');
  const mutedFg = resolveCssVarHex('--muted-foreground');
  const primary = resolveCssVarHex('--primary');
  const primaryFg = resolveCssVarHex('--primary-foreground');
  const success = resolveCssVarHex('--success-solid');
  const successFg = resolveCssVarHex('--success-foreground');
  const destructive = resolveCssVarHex('--destructive-solid');
  const destructiveFg = resolveCssVarHex('--destructive-foreground');
  const accentIndigo = resolveCssVarHex('--accent-indigo');
  const accentCyan = resolveCssVarHex('--accent-cyan');
  const tierNectar = resolveCssVarHex('--tier-nectar');
  const scrim = resolveCssVarHex('--scrim');
  const scrimFg = resolveCssVarHex('--scrim-foreground');
  const errorColor = resolveCssVarHex('--status-dnd');
  const thumb = mixHex(fg, bg, 0.75);
  return {
    appBg,
    bg,
    cardBg,
    secondary,
    muted,
    checker,
    border,
    fg,
    mutedFg,
    primary,
    primaryFg,
    success,
    successFg,
    destructive,
    destructiveFg,
    accentIndigo,
    accentCyan,
    tierNectar,
    scrim,
    scrimFg,
    errorColor,
    thumb,
  };
}

export type IframeThemeColors = ReturnType<typeof getIframeThemeColors>;

const RESPONSIVE_BASE_CSS = `
  *, *::before, *::after { box-sizing: border-box; }
  html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
  img, picture, video { max-width: 100%; height: auto; }
  svg, iframe { max-width: 100%; }
  table { max-width: 100%; }
  pre { overflow-x: auto; }
`;

export function buildResponsiveBaseStyle(): string {
  return `<style id="anticeil-responsive-base">${RESPONSIVE_BASE_CSS}</style>`;
}

export function viewportMetaTagIfMissing(html: string): string {
  if (/<meta[^>]+name=["']viewport["']/i.test(html)) {
    return '';
  }
  return '<meta name="viewport" content="width=device-width, initial-scale=1.0" />';
}

export function buildIframeThemeVarsStyle(c: IframeThemeColors) {
  return `<style id="anticeil-theme-vars">
    :root {
      --background: ${c.appBg};
      --surface-elevated: ${c.bg};
      --card: ${c.cardBg};
      --secondary: ${c.secondary};
      --muted: ${c.muted};
      --accent: ${c.checker};
      --border: ${c.border};
      --foreground: ${c.fg};
      --muted-foreground: ${c.mutedFg};
      --primary: ${c.primary};
      --primary-foreground: ${c.primaryFg};
      --success-solid: ${c.success};
      --success-foreground: ${c.successFg};
      --destructive-solid: ${c.destructive};
      --destructive-foreground: ${c.destructiveFg};
      --accent-indigo: ${c.accentIndigo};
      --accent-cyan: ${c.accentCyan};
      --tier-nectar: ${c.tierNectar};
      --scrim: ${c.scrim};
      --scrim-foreground: ${c.scrimFg};
    }
  </style>`;
}

export function getSanitizedHtml(rawHtml: string): string {
  const colors = getIframeThemeColors();
  const { bg, fg, thumb } = colors;
  const themeVarsStyle = buildIframeThemeVarsStyle(colors);
  const responsiveBaseStyle = buildResponsiveBaseStyle();
  const viewportTag = viewportMetaTagIfMissing(rawHtml);

  if (rawHtml.includes('<!DOCTYPE html>') || rawHtml.includes('<html')) {
    const tailwindTag = rawHtml.includes('cdn.tailwindcss.com') ? '' : '<script src="https://cdn.tailwindcss.com"></script>';
    const gsapTag = rawHtml.includes('gsap') ? '' : '<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script>';
    const headEnd = `${themeVarsStyle}${viewportTag}${responsiveBaseStyle}`;
    if (/<\/head>/i.test(rawHtml)) {
      return rawHtml
        .replace(/<head([^>]*)>/i, `<head$1>${tailwindTag}${gsapTag}`)
        .replace(/<\/head>/i, `${headEnd}</head>`);
    }
    if (/<head([^>]*)>/i.test(rawHtml)) {
      return rawHtml.replace(/<head([^>]*)>/i, `<head$1>${tailwindTag}${gsapTag}${headEnd}`);
    }
    return `${tailwindTag}${gsapTag}${headEnd}${rawHtml}`;
  }

  // Wrap fragment in complete HTML5 template
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script>
  ${themeVarsStyle}
  ${responsiveBaseStyle}
  <style>
    body {
      margin: 0;
      padding: 1rem;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      background-color: ${bg};
      color: ${fg};
    }
    /* Custom scrollbars */
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: ${thumb}; border-radius: 3px; }
  </style>
</head>
<body>
  ${rawHtml}
</body>
</html>`;
}

export function buildArtifactSrcDoc({
  content,
  type,
  lang,
}: {
  content: string;
  type: string;
  lang: string;
}): string {
  if (type.includes('html') || lang === 'html') {
    return getSanitizedHtml(content);
  }
  const colors = getIframeThemeColors();
  const { bg, cardBg, checker, fg, errorColor } = colors;
  const themeVarsStyle = buildIframeThemeVarsStyle(colors);
  if (type.includes('svg') || lang === 'svg') {
    return `<!DOCTYPE html>
<html>
<head>
  ${themeVarsStyle}
  <style>
    body {
      margin: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      background-color: ${cardBg};
      background-image: linear-gradient(45deg, ${checker} 25%, transparent 25%), linear-gradient(-45deg, ${checker} 25%, transparent 25%), linear-gradient(45deg, transparent 75%, ${checker} 75%), linear-gradient(-45deg, transparent 75%, ${checker} 75%);
      background-size: 20px 20px;
      background-position: 0 0, 0 10px, 10px -10px, -10px 0px;
    }
    svg {
      max-width: 90%;
      max-height: 90vh;
      height: auto;
      filter: drop-shadow(0 10px 20px color-mix(in srgb, ${fg} 25%, transparent));
    }
  </style>
</head>
<body>
  ${content}
</body>
</html>`;
  }
  if (type.includes('react') || lang === 'jsx' || lang === 'tsx') {
    // Simple React preview via Babel Standalone
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  ${themeVarsStyle}
  <style>
    body { margin: 0; padding: 1.5rem; background: ${bg}; color: ${fg}; font-family: ui-sans-serif, system-ui; }
  </style>
</head>
<body>
  <div id="root"></div>
  <script type="text/babel">
    ${content}
    try {
      const AppToRender = typeof App !== 'undefined' ? App : (typeof Component !== 'undefined' ? Component : null);
      if (AppToRender) {
        ReactDOM.createRoot(document.getElementById('root')).render(<AppToRender />);
      }
    } catch (e) {
      document.body.innerHTML += '<div style="color:${errorColor};padding:1rem;">Render error: ' + e.message + '</div>';
    }
  </script>
</body>
</html>`;
  }
  return '';
}
