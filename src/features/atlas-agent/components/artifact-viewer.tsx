import React, { useState, useMemo, useRef } from 'react';
import {
  Code2,
  Eye,
  Copy,
  Check,
  Download,
  RotateCw,
  ExternalLink,
  X,
  Globe,
  Palette,
  FileText,
  GitFork,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { mixHex, resolveCssVarHex } from '@/lib/color-utils';
import { LAYOUT_PAGE_SPACING } from '@/lib/layout-constants';
import type { AiArtifact } from '../types';
import { getArtifactFileExtension, isArtifactPreviewable } from '../utils/artifact-parser';
import { AiMarkdown } from './ai-markdown';
import { useTranslation } from '@/core/i18n';

interface ArtifactViewerProps {
  artifact: AiArtifact;
  onClose: () => void;
  className?: string;
}

export function ArtifactViewer({ artifact, onClose, className }: ArtifactViewerProps) {
  const { t } = useTranslation();
  const canPreview = isArtifactPreviewable(artifact);
  const [viewMode, setViewMode] = useState<'preview' | 'code'>(canPreview ? 'preview' : 'code');
  const [copied, setCopied] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const type = artifact.type.toLowerCase();
  const lang = (artifact.language || '').toLowerCase();
  const fileExtension = getArtifactFileExtension(artifact);

  // Copy code handler
  const handleCopy = () => {
    navigator.clipboard.writeText(artifact.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Download code as file
  const handleDownload = () => {
    const filename = `${(artifact.title || 'artifact').toLowerCase().replace(/[^a-z0-9_-]/g, '_')}.${fileExtension}`;
    const blob = new Blob([artifact.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Open preview in new standalone browser tab inside a null-origin sandboxed frame
  const handleOpenInNewTab = () => {
    const innerHtml = iframeSrcDoc || getSanitizedHtml(artifact.content);
    const escapedSrcDoc = innerHtml
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const wrapperHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${(artifact.title || 'Artifact Preview').replace(/[<>&"]/g, '')}</title></head><body style="margin:0;height:100vh;overflow:hidden"><iframe sandbox="allow-scripts allow-modals allow-forms allow-popups" style="border:0;width:100%;height:100%;display:block" srcdoc="${escapedSrcDoc}"></iframe></body></html>`;
    const blob = new Blob([wrapperHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  // Resolve active theme hex colors for standalone srcDoc iframes
  const getIframeThemeColors = () => {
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
  };

  const buildIframeThemeVarsStyle = (c: ReturnType<typeof getIframeThemeColors>) => `<style id="anticeil-theme-vars">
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

  // Format HTML with Tailwind CDN and standard styles for iframe
  const getSanitizedHtml = (rawHtml: string): string => {
    const colors = getIframeThemeColors();
    const { bg, fg, thumb } = colors;
    const themeVarsStyle = buildIframeThemeVarsStyle(colors);

    if (rawHtml.includes('<!DOCTYPE html>') || rawHtml.includes('<html')) {
      const tailwindTag = rawHtml.includes('cdn.tailwindcss.com')
        ? ''
        : '<script src="https://cdn.tailwindcss.com"></script>';
      if (/<head([^>]*)>/i.test(rawHtml)) {
        return rawHtml.replace(/<head([^>]*)>/i, `<head$1>${tailwindTag}${themeVarsStyle}`);
      }
      return `${themeVarsStyle}${rawHtml}`;
    }

    // Wrap fragment in complete HTML5 template
    return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
  ${themeVarsStyle}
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
  };

  const iframeSrcDoc = useMemo(() => {
    if (type.includes('html') || lang === 'html') {
      return getSanitizedHtml(artifact.content);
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
  ${artifact.content}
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
    ${artifact.content}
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
  }, [artifact.content, type, lang, refreshKey]);

  const lines = useMemo(() => {
    return (artifact.content || '').split('\n');
  }, [artifact.content]);

  return (
    <div
      className={cn(
        'flex flex-col h-full bg-background text-foreground select-none overflow-hidden',
        isFullscreen ? 'fixed inset-0 z-50' : 'relative',
        className
      )}
    >
      {/* 1. Artifact Top Navigation Bar */}
      <div className={cn("h-12 border-b border-border flex items-center justify-between shrink-0 bg-card gap-2", LAYOUT_PAGE_SPACING.HORIZONTAL)}>
        {/* Left: Icon, Title & Type */}
        <div className="flex items-center gap-2.5 min-w-0 pr-2">
          <div className="w-6 h-6 rounded-md bg-muted border border-border flex items-center justify-center shrink-0">
            {type.includes('html') ? (
              <Globe className="w-3.5 h-3.5 text-info-text" />
            ) : type.includes('svg') ? (
              <Palette className="w-3.5 h-3.5 text-accent-pink-text" />
            ) : type.includes('markdown') ? (
              <FileText className="w-3.5 h-3.5 text-warning-text" />
            ) : type.includes('mermaid') ? (
              <GitFork className="w-3.5 h-3.5 text-success-text" />
            ) : (
              <Code2 className="w-3.5 h-3.5 text-primary" />
            )}
          </div>
          <span className="font-semibold text-xs truncate text-foreground max-w-[160px] sm:max-w-[240px]">
            {artifact.title || t('Artifact')}
          </span>
          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-muted text-muted-foreground border border-border shrink-0">
            .{fileExtension}
          </span>
        </div>

        {/* Center: Segmented Preview / Code Switch */}
        {canPreview && (
          <div className="flex items-center bg-muted/60 p-0.5 rounded-lg border border-border shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('code')}
              className={cn(
                'flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer',
                viewMode === 'code'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{t('Code')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={cn(
                'flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer',
                viewMode === 'preview'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{t('Preview')}</span>
            </button>
          </div>
        )}

        {/* Right: Actions (Copy, Download, Reload, External, Close) */}
        <div className="flex items-center gap-1 shrink-0">
          {viewMode === 'preview' && (
            <button
              type="button"
              onClick={() => setRefreshKey((prev) => prev + 1)}
              className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
              title={t('Muat Ulang Preview')}
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
            title={copied ? t('Tersalin!') : t('Salin Kode')}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-success-text" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
            title={t('Unduh Berkas')}
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          {canPreview && (
            <button
              type="button"
              onClick={handleOpenInNewTab}
              className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
              title={t('Buka di Tab Baru')}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer hidden sm:flex"
            title={isFullscreen ? t('Keluar Layar Penuh') : t('Layar Penuh')}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer ml-1"
            title={t('Tutup Artifact')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Artifact Content View Area */}
      <div className="flex-1 min-h-0 relative overflow-hidden bg-surface-elevated">
        {viewMode === 'preview' && canPreview ? (
          type.includes('markdown') || lang === 'md' ? (
            <div className="h-full overflow-y-auto custom-scrollbar p-6 bg-surface-elevated">
              <div className="max-w-3xl mx-auto">
                <AiMarkdown content={artifact.content} />
              </div>
            </div>
          ) : (
            <iframe
              key={refreshKey}
              ref={iframeRef}
              srcDoc={iframeSrcDoc}
              title={artifact.title || t('Artifact Preview')}
              sandbox="allow-scripts allow-modals allow-forms allow-popups"
              className="w-full h-full border-0 bg-transparent"
            />
          )
        ) : (
          /* Code View with Line Numbers */
          <div className="h-full flex overflow-auto custom-scrollbar font-mono text-xs select-text">
            {/* Line numbers gutter */}
            <div className="py-4 pl-3 pr-3 text-right bg-muted text-muted-foreground/60 select-none border-r border-border shrink-0 text-[11px] leading-relaxed">
              {lines.map((_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>

            {/* Code text */}
            <pre className="p-4 overflow-x-auto flex-1 leading-relaxed text-foreground text-[11px]">
              <code>{artifact.content}</code>
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
