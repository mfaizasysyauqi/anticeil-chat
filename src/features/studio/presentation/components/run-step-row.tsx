import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Download,
  Loader2,
  Play,
  RotateCcw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import type { StudioStepRun } from '@/shared/api/studio/studio-api';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { cn } from '@/shared/utils';
import { artifactEntries } from '../lib/studio-artifacts';

const STEP_STATUS_STYLE: Record<string, { icon: typeof CheckCircle2; text: string }> = {
  succeeded: { icon: CheckCircle2, text: 'text-success-text' },
  failed: { icon: XCircle, text: 'text-destructive' },
  running: { icon: Loader2, text: 'text-primary' },
  waiting: { icon: ShieldCheck, text: 'text-warning-text' },
  retrying: { icon: Clock3, text: 'text-warning-text' },
  pending: { icon: Clock3, text: 'text-muted-foreground' },
  canceled: { icon: XCircle, text: 'text-muted-foreground' },
};

function useElapsedSeconds(started?: string | null, active = false): number | null {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active || !started) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active, started]);

  if (!started) return null;
  return Math.max(0, Math.floor((now - new Date(started).getTime()) / 1000));
}

function formatLogTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export interface StepRowProps {
  step: StudioStepRun;
  resolvePending: boolean;
  openPending: boolean;
  openPendingKey?: string;
  downloadPending: boolean;
  downloadPendingKey?: string;
  rerunPending: boolean;
  rerunPendingStep?: string;
  onOpenArtifact: (key: string) => void;
  onDownloadArtifact: (key: string, filename: string) => void;
  onRerunStep: (clips: unknown[]) => void;
  onDeleteClip: (index: number) => void;
  deleteClipPending: boolean;
  onApprove: () => void;
  onRetry: () => void;
}

export function StepRow({
  step,
  resolvePending,
  openPending,
  openPendingKey,
  downloadPending,
  downloadPendingKey,
  rerunPending,
  rerunPendingStep,
  onOpenArtifact,
  onDownloadArtifact,
  onRerunStep,
  onDeleteClip,
  deleteClipPending,
  onApprove,
  onRetry,
}: StepRowProps) {
  const { t } = useTranslation();
  const meta = STEP_STATUS_STYLE[step.status] || STEP_STATUS_STYLE.pending;
  const StatusIcon = meta.icon;
  const artifacts = artifactEntries(step.output);
  const logs = step.logs || [];
  const elapsed = useElapsedSeconds(step.started, step.status === 'running');
  const [expanded, setExpanded] = useState(false);
  const Chevron = expanded ? ChevronDown : ChevronRight;

  return (
    <li className="rounded-lg border border-border/60 bg-card/40">
      <div className="flex items-start gap-2 px-2.5 py-2">
        <StatusIcon
          className={cn(
            'mt-0.5 size-3.5 shrink-0',
            meta.text,
            step.status === 'running' && 'animate-spin'
          )}
        />

        <button
          type="button"
          className="min-w-0 flex-1 space-y-1 text-left"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Chevron className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="text-xs font-semibold">{step.step_id}</span>
            <Badge variant="outline" className="text-3xs">
              {step.kind}
            </Badge>
            <span className={cn('text-2xs font-medium', meta.text)}>{step.status}</span>
            {step.attempt > 0 && (
              <span className="text-2xs text-muted-foreground">
                {t('percobaan {{attempt}}/{{max}}', {
                  attempt: step.attempt,
                  max: step.max_attempts,
                })}
              </span>
            )}
            {step.status === 'running' && elapsed !== null && (
              <span className="text-2xs text-muted-foreground">
                {t('{{seconds}} dtk', { seconds: elapsed })}
              </span>
            )}
          </div>

          {step.status === 'running' && (
            <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full w-1/4 rounded-full bg-primary animate-indeterminate-progress" />
            </div>
          )}
        </button>

        <div className="shrink-0 flex items-center gap-1">
          {step.kind === 'approval' && step.status === 'waiting' && (
            <Button size="xs" loading={resolvePending} onClick={onApprove}>
              {t('Setujui')}
            </Button>
          )}
          {step.status === 'failed' && (
            <Button size="xs" variant="outline" loading={resolvePending} onClick={onRetry}>
              <RotateCcw />
              {t('Ulangi')}
            </Button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="space-y-2 border-t border-border/50 bg-muted/20 px-2.5 py-2">
          {step.error && <p className="text-2xs text-destructive break-words">{step.error}</p>}

          {step.output != null && (
            <pre className="max-h-40 overflow-auto rounded-md bg-muted/50 p-2 text-3xs font-mono whitespace-pre-wrap break-all">
              {JSON.stringify(step.output, null, 2)}
            </pre>
          )}

          {artifacts.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {artifacts.map(([key, value]) => {
                const filename = value.split(/[\\/]/).pop() || key;

                return (
                  <div key={key} className="flex items-center gap-1">
                    <Button
                      size="xs"
                      variant="outline"
                      loading={openPending && openPendingKey === key}
                      onClick={() => onOpenArtifact(key)}
                    >
                      <Play />
                      {key}
                      <span className="text-muted-foreground truncate max-w-32">{filename}</span>
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      title={t('Unduh')}
                      loading={downloadPending && downloadPendingKey === key}
                      onClick={() => onDownloadArtifact(key, filename)}
                    >
                      <Download />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          {logs.length > 0 && (
            <details className="group/logs">
              <summary className="cursor-pointer select-none text-2xs text-muted-foreground hover:text-foreground">
                {t('Log ({{count}})', { count: logs.length })}
              </summary>
              <ul className="mt-1 max-h-40 space-y-0.5 overflow-auto rounded-md bg-muted/40 p-2">
                {logs.map((log, index) => (
                  <li
                    key={`${log.created}-${index}`}
                    className={cn(
                      'text-3xs font-mono break-words',
                      log.level === 'error'
                        ? 'text-destructive'
                        : log.level === 'warn'
                          ? 'text-warning-text'
                          : 'text-muted-foreground'
                    )}
                  >
                    <span className="opacity-60">{formatLogTime(log.created)}</span> {log.message}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {Array.isArray(step.output?.clips) && step.output.clips.length > 0 && (
            <ClipsEditor
              step={step}
              pending={rerunPending && rerunPendingStep === step.step_id}
              onRerun={onRerunStep}
              onDelete={onDeleteClip}
              deletePending={deleteClipPending}
            />
          )}
        </div>
      )}
    </li>
  );
}

interface ClipsEditorProps {
  step: StudioStepRun;
  pending: boolean;
  onRerun: (clips: unknown[]) => void;
  onDelete: (index: number) => void;
  deletePending: boolean;
}

function normalizeClip(clip: any) {
  const start = Number(clip?.start) || 0;
  const end = typeof clip?.end === 'number' ? clip.end : start + (Number(clip?.duration) || 0);
  return { ...clip, start, end };
}

function ClipsEditor({ step, pending, onRerun, onDelete, deletePending }: ClipsEditorProps) {
  const { t } = useTranslation();
  const clips: any[] = Array.isArray(step.output?.clips) ? step.output.clips : [];
  const [draft, setDraft] = useState<any[]>(() => clips.map(normalizeClip));

  useEffect(() => {
    setDraft(
      (Array.isArray(step.output?.clips) ? step.output.clips : []).map((clip: any) =>
        normalizeClip(clip)
      )
    );
  }, [step.output]);

  const update = (index: number, patch: Record<string, unknown>) => {
    setDraft((previous) =>
      previous.map((clip, i) => (i === index ? { ...clip, ...patch } : clip))
    );
  };

  const move = (index: number, delta: number) => {
    setDraft((previous) => {
      const target = index + delta;
      if (target < 0 || target >= previous.length) return previous;
      const next = [...previous];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  return (
    <div className="space-y-1.5 border-t border-border/50 pt-2">
      <p className="text-2xs font-semibold text-muted-foreground">{t('Review klip')}</p>

      {draft.map((clip, index) => (
        <div key={index} className="flex items-center gap-1">
          <span className="min-w-0 flex-1 truncate text-2xs">
            {index + 1}. {clip.title || t('Klip')}
          </span>
          <Input
            thin
            type="number"
            step="0.1"
            value={clip.start ?? 0}
            onChange={(event) => update(index, { start: Number(event.target.value) })}
            className="w-20"
          />
          <Input
            thin
            type="number"
            step="0.1"
            value={clip.end ?? 0}
            onChange={(event) => update(index, { end: Number(event.target.value) })}
            className="w-20"
          />
          <Button size="icon-xs" variant="outline" onClick={() => move(index, -1)}>
            <ArrowUp />
          </Button>
          <Button size="icon-xs" variant="outline" onClick={() => move(index, 1)}>
            <ArrowDown />
          </Button>
          <Button
            size="icon-xs"
            variant="outline"
            title={t('Hapus klip')}
            loading={deletePending}
            onClick={() => {
              if (window.confirm(t('Hapus klip ini beserta filenya?'))) onDelete(index);
            }}
          >
            <Trash2 />
          </Button>
        </div>
      ))}

      <Button size="xs" loading={pending} onClick={() => onRerun(draft)}>
        <RotateCcw />
        {t('Terapkan & jalankan ulang')}
      </Button>
    </div>
  );
}
