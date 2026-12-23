import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Clapperboard, Plus } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING } from '@/core/constants/layout';
import { studioApi, TERMINAL_RUN_STATUSES } from '@/shared/api/studio/studio-api';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils';
import { TemplateDetail } from '@/features/studio/presentation/components/template-detail';
import { RunTimeline } from '@/features/studio/presentation/components/run-timeline';
import { RunHistoryCard } from '@/features/studio/presentation/components/run-history-card';
import { StorageCard } from '@/features/studio/presentation/components/storage-card';

export function StudioPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [clipStart, setClipStart] = useState('0');
  const [clipDuration, setClipDuration] = useState('10');
  const [aspect, setAspect] = useState('9:16');
  const [subtitles, setSubtitles] = useState(true);
  const [subtitleYPercent, setSubtitleYPercent] = useState(78);
  const [subtitleStyle, setSubtitleStyle] = useState('clean');
  const [subtitleMaxWords, setSubtitleMaxWords] = useState('3');
  const [subtitleHighlight, setSubtitleHighlight] = useState(false);
  const [subtitleSegments, setSubtitleSegments] = useState<
    { start: string; end: string; position: string }[]
  >([]);
  const [subtitleFontFamily, setSubtitleFontFamily] = useState('Inter');
  const [subtitleFontScale, setSubtitleFontScale] = useState('1');
  const [subtitleFontWeight, setSubtitleFontWeight] = useState('normal');
  const [subtitleFontStyle, setSubtitleFontStyle] = useState('normal');
  const [subtitleAlign, setSubtitleAlign] = useState<'left' | 'center' | 'right'>('center');
  const [subtitleAnimation, setSubtitleAnimation] = useState('none');
  const [cameraMotion, setCameraMotion] = useState('none');
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);

  const templatesQuery = useQuery({
    queryKey: ['studio', 'templates'],
    queryFn: () => studioApi.listTemplates(),
  });

  const templates = templatesQuery.data?.items || [];
  const activeTemplate = templates[0] || null;

  const runQuery = useQuery({
    queryKey: ['studio', 'run', activeRunId],
    queryFn: () => studioApi.getRun(activeRunId as string),
    enabled: Boolean(activeRunId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status && (TERMINAL_RUN_STATUSES as readonly string[]).includes(status)) return false;
      return 1500;
    },
  });

  const runsQuery = useQuery({
    queryKey: ['studio', 'runs'],
    queryFn: () => studioApi.listRuns(),
    refetchInterval: 3000,
  });

  const invalidateRun = () => {
    queryClient.invalidateQueries({ queryKey: ['studio', 'run', activeRunId] });
  };

  const createTemplate = useMutation({
    mutationFn: () => studioApi.createBuiltinTemplate(),
    onSuccess: () => {
      setActiveRunId(null);
      queryClient.invalidateQueries({ queryKey: ['studio', 'templates'] });
      toast.success(t('Template Clip Studio dibuat.'));
    },
    onError: (error: any) => toast.error(error?.message || t('Gagal membuat template.')),
  });

  const startRun = useMutation({
    mutationFn: async () => {
      if (!activeTemplate) throw new Error(t('Pilih template dulu.'));
      if (!videoFile) throw new Error(t('Pilih file video dulu.'));
      const uploaded = await studioApi.uploadVideo(videoFile, setUploadPercent);
      return studioApi.createRun(activeTemplate.id, {
        videoPath: uploaded.path,
        start: Number(clipStart) || 0,
        duration: Number(clipDuration) || 10,
        aspect,
        subtitles,
        subtitleStyle,
        subtitleMaxWords: Number(subtitleMaxWords),
        subtitleHighlight,
        subtitleYPercent,
        subtitleFontFamily,
        subtitleFontScale: Number(subtitleFontScale),
        subtitleFontWeight,
        subtitleFontStyle,
        subtitleAlign,
        subtitleAnimation,
        cameraMotion,
        subtitleYSegments: subtitleSegments
          .map((segment) => ({
            start: Number(segment.start),
            end: Number(segment.end),
            position: segment.position,
          }))
          .filter(
            (segment) =>
              Number.isFinite(segment.start) &&
              Number.isFinite(segment.end) &&
              segment.end > segment.start
          ),
      });
    },
    onSuccess: (run) => {
      setActiveRunId(run.id);
      queryClient.invalidateQueries({ queryKey: ['studio', 'runs'] });
      toast.success(t('Run dimulai.'));
    },
    onError: (error: any) => toast.error(error?.message || t('Gagal memulai run.')),
    onSettled: () => setUploadPercent(null),
  });

  const resolveStep = useMutation({
    mutationFn: (params: { runId: string; stepId: string; action: 'approve' | 'retry' }) => {
      if (params.action === 'approve') {
        return studioApi.approveStep(params.runId, params.stepId);
      }
      return studioApi.retryStep(params.runId, params.stepId);
    },
    onSuccess: () => invalidateRun(),
    onError: (error: any) => toast.error(error?.message || t('Aksi gagal.')),
  });

  const cancelRun = useMutation({
    mutationFn: (runId: string) => studioApi.cancelRun(runId),
    onSuccess: () => invalidateRun(),
    onError: (error: any) => toast.error(error?.message || t('Gagal membatalkan run.')),
  });

  const activeRun = runQuery.data || null;

  const deleteRun = useMutation({
    mutationFn: (runId: string) => studioApi.deleteRun(runId),
    onSuccess: (_result, runId) => {
      if (activeRunId === runId) setActiveRunId(null);
      queryClient.invalidateQueries({ queryKey: ['studio', 'runs'] });
      queryClient.invalidateQueries({ queryKey: ['storage', 'summary'] });
      toast.success(t('Run dihapus.'));
    },
    onError: (error: any) => toast.error(error?.message || t('Gagal menghapus run.')),
  });

  const createTemplateButton = (
    <Button
      size="xs"
      variant="outline"
      className="shrink-0"
      loading={createTemplate.isPending}
      onClick={() => createTemplate.mutate()}
    >
      <Plus />
      {t('Clip baru')}
    </Button>
  );

  const templateSettings = activeTemplate ? (
    <TemplateDetail
      template={activeTemplate}
      videoFile={videoFile}
      onVideoFile={setVideoFile}
      clipStart={clipStart}
      onClipStart={setClipStart}
      clipDuration={clipDuration}
      onClipDuration={setClipDuration}
      aspect={aspect}
      onAspect={setAspect}
      subtitles={subtitles}
      onSubtitles={setSubtitles}
      subtitleYPercent={subtitleYPercent}
      onSubtitleYPercent={setSubtitleYPercent}
      subtitleSegments={subtitleSegments}
      onSubtitleSegments={setSubtitleSegments}
      subtitleFontFamily={subtitleFontFamily}
      onSubtitleFontFamily={setSubtitleFontFamily}
      subtitleFontScale={subtitleFontScale}
      onSubtitleFontScale={setSubtitleFontScale}
      subtitleFontWeight={subtitleFontWeight}
      onSubtitleFontWeight={setSubtitleFontWeight}
      subtitleFontStyle={subtitleFontStyle}
      onSubtitleFontStyle={setSubtitleFontStyle}
      subtitleAlign={subtitleAlign}
      onSubtitleAlign={setSubtitleAlign}
      subtitleAnimation={subtitleAnimation}
      onSubtitleAnimation={setSubtitleAnimation}
      cameraMotion={cameraMotion}
      onCameraMotion={setCameraMotion}
      subtitleStyle={subtitleStyle}
      onSubtitleStyle={setSubtitleStyle}
      subtitleMaxWords={subtitleMaxWords}
      onSubtitleMaxWords={setSubtitleMaxWords}
      subtitleHighlight={subtitleHighlight}
      onSubtitleHighlight={setSubtitleHighlight}
      uploadPercent={uploadPercent}
      startPending={startRun.isPending}
      onStart={() => startRun.mutate()}
      headerAction={createTemplateButton}
    />
  ) : null;

  const sideCards = activeTemplate ? (
    <div className="space-y-2">
      <RunHistoryCard
        runs={runsQuery.data?.items || []}
        onSelectRun={setActiveRunId}
        onDeleteRun={(runId) => deleteRun.mutate(runId)}
        deletingRunId={deleteRun.isPending ? (deleteRun.variables as string) : null}
      />
      <StorageCard />
    </div>
  ) : null;

  const sidebarContent = (
    <div className="space-y-2">
      {templateSettings}
      {sideCards}
    </div>
  );

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background text-foreground">
      <div
        className={cn(
          'flex w-full min-h-0 flex-1 flex-col gap-3',
          CHANNEL_HORIZONTAL_PADDING,
          CHANNEL_VERTICAL_PADDING
        )}
      >
        {activeRun ? (
          <RunTimeline
            run={activeRun}
            resolvePending={resolveStep.isPending}
            cancelPending={cancelRun.isPending}
            onApprove={(stepId) =>
              resolveStep.mutate({ runId: activeRun.id, stepId, action: 'approve' })
            }
            onRetry={(stepId) =>
              resolveStep.mutate({ runId: activeRun.id, stepId, action: 'retry' })
            }
            onCancel={() => cancelRun.mutate(activeRun.id)}
            onRunDeleted={() => setActiveRunId(null)}
            sidebar={sidebarContent}
          />
        ) : (
          <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,380px)] max-xl:block max-xl:space-y-3 max-xl:overflow-y-auto custom-scrollbar">
            <section className="flex min-h-0 min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-3">
              <div className="flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-black/40">
                <div className="flex max-w-xs flex-col items-center gap-2 px-4 text-center text-muted-foreground">
                  <Clapperboard className="size-8 opacity-40" />
                  <p className="text-xs">
                    {t('Belum ada video. Atur di kanan lalu jalankan template.')}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 shrink-0">
                <h3 className="text-2xs font-semibold text-muted-foreground">
                  {t('Hasil klip')}
                </h3>
                <div className="flex aspect-video w-full max-w-xs items-center justify-center rounded-lg border border-dashed border-border px-3 text-center text-3xs text-muted-foreground">
                  {t('Klip akan muncul di sini setelah run selesai.')}
                </div>
              </div>
            </section>

            <aside className="min-w-0 space-y-2 xl:min-h-0 xl:overflow-y-auto custom-scrollbar">
              {activeTemplate ? (
                <>
                  {templateSettings}
                  {sideCards}
                </>
              ) : (
                <>
                  {createTemplateButton}
                  <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    {t('Belum ada template. Buat template Clip Studio untuk mulai.')}
                  </div>
                </>
              )}
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
