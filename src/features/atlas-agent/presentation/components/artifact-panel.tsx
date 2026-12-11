import { cn } from '@/shared/utils/index';
import type { AiArtifact } from '@/features/atlas-agent/domain/entities/index';
import { ArtifactViewer } from '@/features/atlas-agent/presentation/components/artifact-viewer';

export interface ArtifactPanelProps {
  artifact: AiArtifact;
  artifactWidth: number | null;
  isResizingArtifact: boolean;
  isMobile: boolean;
  onClose: () => void;
  onResizeStart: (e: React.MouseEvent) => void;
  onResizeReset: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ArtifactPanel({
  artifact,
  artifactWidth,
  isResizingArtifact,
  isMobile,
  onClose,
  onResizeStart,
  onResizeReset,
  t,
}: ArtifactPanelProps) {
  return (
    <>
      <div
        className={cn(
          'relative flex flex-col min-h-0 min-w-0 overflow-hidden bg-card border-l border-border/80 animate-in slide-in-from-right-4 duration-200',
          'w-full',
          artifactWidth ? 'md:w-auto shrink-0' : 'md:basis-1/2 md:w-1/2 md:flex-1',
          !isResizingArtifact && 'transition-all duration-150'
        )}
        style={!isMobile && artifactWidth ? { width: `${artifactWidth}px`, flex: 'none' } : undefined}
      >
        <div
          role="separator"
          aria-orientation="vertical"
          title={t('Tarik untuk mengubah ukuran artifact (Double-klik untuk reset ke 50/50)')}
          onMouseDown={onResizeStart}
          onDoubleClick={onResizeReset}
          className="hidden md:flex absolute top-0 -left-1.5 w-3 h-full cursor-col-resize z-30 items-center justify-center select-none group"
        >
          <div
            className={cn(
              'w-1 h-8 rounded-full transition-colors',
              isResizingArtifact
                ? 'bg-primary'
                : 'bg-border/60 group-hover:bg-primary/80 group-hover:h-12'
            )}
          />
        </div>

        <ArtifactViewer artifact={artifact} onClose={onClose} />
      </div>

      {isResizingArtifact && (
        <div className="fixed inset-0 z-50 cursor-col-resize select-none" />
      )}
    </>
  );
}
