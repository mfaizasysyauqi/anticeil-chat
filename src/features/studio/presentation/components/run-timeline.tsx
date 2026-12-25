import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Clapperboard, Trash2 } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { studioApi, TERMINAL_RUN_STATUSES, type StudioRun } from '@/shared/api/studio/studio-api';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { videoArtifacts, type VideoArtifact } from '../lib/studio-artifacts';
import { RunResults } from './run-results';
import { StepRow } from './run-step-row';

export interface RunTimelineProps {
  run: StudioRun;
  resolvePending: boolean;
  cancelPending: boolean;
  onApprove: (stepId: string) => void;
  onRetry: (stepId: string) => void;
  onCancel: () => void;
  onRunDeleted?: () => void;
  sidebar?: ReactNode;
}

interface ActiveMedia {
  id: string;
  url: string;
  type: string;
}

export function RunTimeline({
  run,
  resolvePending,
  cancelPending,
  onApprove,
  onRetry,
  onCancel,
  onRunDeleted,
  sidebar,
}: RunTimelineProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const isTerminal = (TERMINAL_RUN_STATUSES as readonly string[]).includes(run.status);
  const artifacts = videoArtifacts(run);
  const [activeMedia, setActiveMedia] = useState<ActiveMedia | null>(null);
  const mediaUrlsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    return () => {
      Object.values(mediaUrlsRef.current).forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const cacheUrl = (id: string, blob: Blob) => {
    if (mediaUrlsRef.current[id]) return mediaUrlsRef.current[id];
    const url = URL.createObjectURL(blob);
    mediaUrlsRef.current = { ...mediaUrlsRef.current, [id]: url };
    return url;
  };

  const playArtifact = useMutation({
    mutationFn: (artifact: VideoArtifact) =>
      studioApi
        .downloadArtifact(run.id, artifact.stepId, artifact.key)
        .then((blob) => ({ artifact, blob })),
    onSuccess: ({ artifact, blob }) => {
      setActiveMedia({ id: artifact.id, url: cacheUrl(artifact.id, blob), type: blob.type });
    },
    onError: (error: any) => toast.error(error?.message || t('Gagal membuka hasil.')),
  });

  const openArtifact = useMutation({
    mutationFn: (params: { stepId: string; key: string }) =>
      studioApi
        .downloadArtifact(run.id, params.stepId, params.key)
        .then((blob) => ({ ...params, blob })),
    onSuccess: ({ stepId, key, blob }) => {
      if (blob.type.startsWith('video/') || blob.type.startsWith('audio/')) {
        const id = `${stepId}:${key}`;
        setActiveMedia({ id, url: cacheUrl(id, blob), type: blob.type });
      } else {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    },
    onError: (error: any) => toast.error(error?.message || t('Gagal membuka hasil.')),
  });

  const rerunStep = useMutation({
    mutationFn: (params: { stepId: string; clips: unknown[] }) =>
      studioApi.rerunStep(run.id, params.stepId, { clips: params.clips }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['studio', 'run', run.id] });
      toast.success(t('Langkah dijadwalkan ulang.'));
    },
    onError: (error: any) => toast.error(error?.message || t('Gagal menjalankan ulang.')),
  });

  const downloadArtifact = useMutation({
    mutationFn: (params: { stepId: string; key: string; filename: string }) =>
      studioApi
        .downloadArtifact(run.id, params.stepId, params.key)
        .then((blob) => ({ blob, ...params })),
    onSuccess: ({ blob, filename }) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
    onError: (error: any) => toast.error(error?.message || t('Gagal mengunduh hasil.')),
  });

  const deleteRun = useMutation({
    mutationFn: () => studioApi.deleteRun(run.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['studio', 'runs'] });
      queryClient.invalidateQueries({ queryKey: ['storage', 'summary'] });
      toast.success(t('Run dihapus.'));
      onRunDeleted?.();
    },
    onError: (error: any) => toast.error(error?.message || t('Gagal menghapus run.')),
  });

  const deleteClip = useMutation({
    mutationFn: (params: { stepId: string; index: number }) =>
      studioApi.deleteClip(run.id, params.stepId, params.index),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['studio', 'run', run.id] });
      queryClient.invalidateQueries({ queryKey: ['storage', 'summary'] });
      toast.success(t('Klip dihapus.'));
    },
    onError: (error: any) => toast.error(error?.message || t('Gagal menghapus klip.')),
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 rounded-xl border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-bold">{t('Run')}</h2>
          <Badge variant="outline" className="text-3xs font-mono truncate">
            {run.id}
          </Badge>
          <Badge variant="outline" className="text-3xs">
            {run.status}
          </Badge>
        </div>
        {!isTerminal && (
          <Button size="xs" variant="outline" loading={cancelPending} onClick={onCancel}>
            {t('Batalkan')}
          </Button>
        )}
        <Button
          size="icon-xs"
          variant="outline"
          title={t('Hapus run')}
          loading={deleteRun.isPending}
          onClick={() => {
            if (window.confirm(t('Hapus run ini beserta semua file hasilnya?'))) {
              deleteRun.mutate();
            }
          }}
        >
          <Trash2 />
        </Button>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,380px)] max-xl:overflow-y-auto custom-scrollbar">
        <div className="flex min-h-0 min-w-0 flex-col gap-2">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-black">
            <div className="flex min-h-0 flex-1 items-center justify-center">
              {activeMedia ? (
                activeMedia.type.startsWith('audio/') ? (
                  <audio controls autoPlay src={activeMedia.url} className="w-full px-2" />
                ) : (
                  <video
                    controls
                    autoPlay
                    src={activeMedia.url}
                    className="max-h-full max-w-full object-contain"
                  />
                )
              ) : (
                <div className="flex h-full min-h-48 flex-col items-center justify-center gap-2 text-muted-foreground sm:min-h-64">
                  <Clapperboard className="size-8 opacity-40" />
                  <p className="text-xs">{t('Pilih klip di bawah untuk diputar.')}</p>
                </div>
              )}
            </div>

            {activeMedia && (
              <div className="flex items-center justify-between gap-2 border-t border-border/40 px-3 py-1.5">
                <span className="truncate text-2xs font-medium text-muted-foreground">
                  {artifacts.find(
                    (artifact) =>
                      artifact.id === activeMedia.id || `${artifact.id}:raw` === activeMedia.id
                  )?.title || activeMedia.type}
                </span>
                <span className="shrink-0 font-mono text-3xs text-muted-foreground/70">
                  {activeMedia.id}
                </span>
              </div>
            )}
          </div>

          <RunResults
            artifacts={artifacts}
            activeId={activeMedia?.id}
            pendingId={playArtifact.isPending ? playArtifact.variables?.id : undefined}
            onPlay={(artifact) => playArtifact.mutate(artifact)}
          />
        </div>

        <div className="min-h-0 min-w-0 space-y-1.5 overflow-y-auto custom-scrollbar pl-1">
          {sidebar}

          <h3 className="text-2xs font-bold text-muted-foreground label-caps">{t('Langkah run')}</h3>

          <ol className="space-y-1.5">
            {run.steps.map((step) => (
              <StepRow
                key={step.id}
                step={step}
                resolvePending={resolvePending}
                openPending={openArtifact.isPending}
                openPendingKey={openArtifact.isPending ? openArtifact.variables?.key : undefined}
                downloadPending={downloadArtifact.isPending}
                downloadPendingKey={
                  downloadArtifact.isPending ? downloadArtifact.variables?.key : undefined
                }
                rerunPending={rerunStep.isPending}
                rerunPendingStep={rerunStep.isPending ? rerunStep.variables?.stepId : undefined}
                onOpenArtifact={(key) => openArtifact.mutate({ stepId: step.step_id, key })}
                onDownloadArtifact={(key, filename) =>
                  downloadArtifact.mutate({ stepId: step.step_id, key, filename })
                }
                onRerunStep={(clips) => rerunStep.mutate({ stepId: step.step_id, clips })}
                onDeleteClip={(index) => deleteClip.mutate({ stepId: step.step_id, index })}
                deleteClipPending={deleteClip.isPending}
                onApprove={() => onApprove(step.step_id)}
                onRetry={() => onRetry(step.step_id)}
              />
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
