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
import { cn } from '@/shared/utils/index';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import type { AiArtifact } from '@/features/atlas-agent/domain/entities/index';

interface ArtifactViewerToolbarProps {
  artifact: AiArtifact;
  type: string;
  fileExtension: string;
  canPreview: boolean;
  viewMode: 'preview' | 'code';
  onViewModeChange: (mode: 'preview' | 'code') => void;
  onRefresh: () => void;
  copied: boolean;
  onCopy: () => void;
  onDownload: () => void;
  onOpenInNewTab: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onClose: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ArtifactViewerToolbar({
  artifact,
  type,
  fileExtension,
  canPreview,
  viewMode,
  onViewModeChange,
  onRefresh,
  copied,
  onCopy,
  onDownload,
  onOpenInNewTab,
  isFullscreen,
  onToggleFullscreen,
  onClose,
  t,
}: ArtifactViewerToolbarProps) {
  return (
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
        <span className="px-1.5 py-0.5 rounded text-xss font-mono font-bold bg-muted text-muted-foreground border border-border shrink-0">
          .{fileExtension}
        </span>
      </div>

      {/* Center: Segmented Preview / Code Switch */}
      {canPreview && (
        <div className="flex items-center bg-muted/60 p-0.5 rounded-lg border border-border shrink-0">
          <button
            type="button"
            onClick={() => onViewModeChange('code')}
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
            onClick={() => onViewModeChange('preview')}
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
            onClick={onRefresh}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
            title={t('Muat Ulang Preview')}
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={onCopy}
          className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
          title={copied ? t('Tersalin!') : t('Salin Kode')}
        >
          {copied ? <Check className="w-3.5 h-3.5 text-success-text" /> : <Copy className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onDownload}
          className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
          title={t('Unduh Berkas')}
        >
          <Download className="w-3.5 h-3.5" />
        </button>

        {canPreview && (
          <button
            type="button"
            onClick={onOpenInNewTab}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
            title={t('Buka di Tab Baru')}
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={onToggleFullscreen}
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
  );
}
