import { Loader2, Play } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils';
import type { VideoArtifact } from '../lib/studio-artifacts';

export interface RunResultsProps {
  artifacts: VideoArtifact[];
  activeId?: string;
  pendingId?: string;
  onPlay: (artifact: VideoArtifact) => void;
}

export function RunResults({ artifacts, activeId, pendingId, onPlay }: RunResultsProps) {
  const { t } = useTranslation();

  if (artifacts.length === 0) return null;

  return (
    <div className="space-y-1.5">
      <h3 className="text-2xs font-semibold text-muted-foreground">{t('Hasil klip')}</h3>

      <div className="flex gap-2 overflow-x-auto pb-1 custom-scrollbar">
        {artifacts.map((artifact) => (
          <Button
            key={artifact.id}
            type="button"
            variant="outline"
            onClick={() => onPlay(artifact)}
            className={cn(
              'group h-auto w-44 shrink-0 flex-col items-stretch gap-1.5 rounded-xl p-1.5 text-left',
              activeId === artifact.id
                ? 'border-primary bg-primary/5 ring-1 ring-primary'
                : 'hover:border-primary/50'
            )}
          >
            <span className="flex h-16 w-full items-center justify-center rounded-lg bg-muted/50">
              {pendingId === artifact.id ? (
                <Loader2 className="size-4 animate-spin text-primary" />
              ) : (
                <Play className="size-4 text-muted-foreground transition-colors group-hover:text-primary" />
              )}
            </span>
            <span className="truncate px-0.5 text-2xs font-semibold">{artifact.title}</span>
            <span className="truncate px-0.5 text-3xs font-normal text-muted-foreground">
              {artifact.filename}
            </span>
          </Button>
        ))}
      </div>
    </div>
  );
}
