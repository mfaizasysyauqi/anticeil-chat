import { EyeOff, Flame, Loader2, Play } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils';
import { rawVariant, type VideoArtifact } from '../lib/studio-artifacts';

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
        {artifacts.map((artifact) => {
          const raw = rawVariant(artifact);

          return (
            <div key={artifact.id} className="w-44 shrink-0 space-y-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => onPlay(artifact)}
                className={cn(
                  'group h-auto w-full flex-col items-stretch gap-1.5 rounded-xl p-1.5 text-left',
                  activeId === artifact.id
                    ? 'border-primary bg-primary/5 ring-1 ring-primary'
                    : 'hover:border-primary/50'
                )}
              >
                <span className="relative flex h-16 w-full items-center justify-center rounded-lg bg-muted/50">
                  {pendingId === artifact.id ? (
                    <Loader2 className="size-4 animate-spin text-primary" />
                  ) : (
                    <Play className="size-4 text-muted-foreground transition-colors group-hover:text-primary" />
                  )}
                  {typeof artifact.viralityScore === 'number' && (
                    <span
                      className={cn(
                        'absolute right-1 top-1 flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-3xs font-bold',
                        scoreClassName(artifact.viralityScore)
                      )}
                    >
                      <Flame className="size-2.5" />
                      {artifact.viralityScore}%
                    </span>
                  )}
                </span>
                <span className="truncate px-0.5 text-2xs font-semibold">{artifact.title}</span>
                <span className="truncate px-0.5 text-3xs font-normal text-muted-foreground">
                  {artifact.filename}
                </span>
                {artifact.reason && (
                  <span
                    title={artifact.reason}
                    className="truncate px-0.5 text-3xs font-normal text-muted-foreground/80"
                  >
                    {artifact.reason}
                  </span>
                )}
              </Button>

              {raw && (
                <Button
                  type="button"
                  size="xs"
                  variant={activeId === raw.id ? 'secondary' : 'outline'}
                  className="w-full justify-center gap-1"
                  onClick={() => onPlay(raw)}
                >
                  {pendingId === raw.id ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <EyeOff className="size-3" />
                  )}
                  {t('Tanpa subtitle')}
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function scoreClassName(score: number): string {
  if (score >= 75) return 'bg-emerald-500/90 text-white';
  if (score >= 50) return 'bg-amber-500/90 text-black';
  return 'bg-muted text-muted-foreground';
}
