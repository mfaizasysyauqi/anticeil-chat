import { useState, useMemo, useRef } from 'react';
import { cn } from '@/shared/utils/index';
import type { AiArtifact } from '@/shared/contracts/atlas-agent/index';
import { getArtifactFileExtension, isArtifactPreviewable } from '@/shared/utils/atlas/artifact-parser.ts';
import { AiMarkdown } from '@/shared/ui/atlas/ai-markdown.tsx';
import { useTranslation } from '@/core/i18n/index';
import { buildArtifactSrcDoc, getSanitizedHtml } from '@/shared/ui/atlas/artifact-viewer-iframe.ts';
import { buildPythonPreviewSrcDoc } from '@/shared/ui/atlas/artifact-python-preview.ts';
import { ArtifactViewerToolbar } from '@/shared/ui/atlas/artifact-viewer-toolbar.tsx';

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
    const wrapperHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${(artifact.title || 'Artifact Preview').replace(/[<>&"]/g, '')}</title></head><body style="margin:0;height:100vh;overflow:hidden"><iframe sandbox="allow-scripts allow-modals allow-forms allow-popups" style="border:0;width:100%;height:100%;display:block" srcdoc="${escapedSrcDoc}"></iframe></body></html>`;
    const blob = new Blob([wrapperHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const iframeSrcDoc = useMemo(() => {
    const isPython = lang === 'python' || lang === 'py';
    if (isPython) {
      return buildPythonPreviewSrcDoc(artifact.content);
    }
    return buildArtifactSrcDoc({ content: artifact.content, type, lang });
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
      <ArtifactViewerToolbar
        artifact={artifact}
        type={type}
        fileExtension={fileExtension}
        canPreview={canPreview}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onRefresh={() => setRefreshKey((prev) => prev + 1)}
        copied={copied}
        onCopy={handleCopy}
        onDownload={handleDownload}
        onOpenInNewTab={handleOpenInNewTab}
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => setIsFullscreen((prev) => !prev)}
        onClose={onClose}
        t={t}
      />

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
            <div className="py-4 pl-3 pr-3 text-right bg-muted text-muted-foreground/60 select-none border-r border-border shrink-0 text-2xs leading-relaxed">
              {lines.map((_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>

            {/* Code text */}
            <pre className="p-4 overflow-x-auto flex-1 leading-relaxed text-foreground text-2xs">
              <code>{artifact.content}</code>
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
