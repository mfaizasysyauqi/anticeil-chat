import { useEffect, useState } from 'react';
import { Mic, NotebookPen, X } from 'lucide-react';
import { translate, useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty';
import { cn } from '@/shared/utils';
import { useNotetaker } from '@/features/notetaker/presentation/hooks/use-notetaker';
import { NotetakerMeetingList } from '@/features/notetaker/presentation/components/notetaker-meeting-list';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { NotetakerMeetingDetail } from '@/features/notetaker/presentation/components/notetaker-meeting-detail';
import { NotetakerRecordPanel } from '@/features/notetaker/presentation/components/notetaker-record-panel';
import { useNotetakerStore } from '@/features/notetaker/presentation/stores/notetaker-store';

export function NotetakerOverlay() {
  const isOpen = useNotetakerStore((state) => state.isOpen);
  const close = useNotetakerStore((state) => state.close);
  if (!isOpen) return null;
  return <NotetakerWorkspace onClose={close} />;
}

export function NotetakerPanel() {
  return <NotetakerWorkspace variant="inline" />;
}

function NotetakerWorkspace({
  onClose,
  variant = 'overlay',
}: {
  onClose?: () => void;
  variant?: 'overlay' | 'inline';
}) {
  const { t } = useTranslation();
  const controller = useNotetaker();
  const [isRecordPanelOpen, setIsRecordPanelOpen] = useState(false);
  const [isMobileDetailOpen, setIsMobileDetailOpen] = useState(false);
  const isInline = variant === 'inline';

  const pendingMeetingId = useNotetakerStore((state) => state.selectedMeetingId);
  const pendingRecordOpen = useNotetakerStore((state) => state.isRecordOpen);
  const clearPendingAction = useNotetakerStore((state) => state.clearPendingAction);

  useEffect(() => {
    if (pendingRecordOpen) {
      setIsRecordPanelOpen(true);
      setIsMobileDetailOpen(true);
      clearPendingAction();
    } else if (pendingMeetingId) {
      if (!controller.isRecording) {
        controller.setActiveMeetingId(pendingMeetingId);
        setIsRecordPanelOpen(false);
        setIsMobileDetailOpen(true);
      }
      clearPendingAction();
    }
  }, [pendingRecordOpen, pendingMeetingId, clearPendingAction, controller]);

  const handleClose = () => {
    if (controller.isRecording) controller.stopRecording();
    onClose?.();
  };

  const handleSelect = (id: string) => {
    if (controller.isRecording) {
      toast.info(translate('Stop rekaman dulu sebelum membuka catatan lain.'));
      return;
    }
    controller.setActiveMeetingId(id);
    setIsRecordPanelOpen(false);
    setIsMobileDetailOpen(true);
  };

  const handleNew = () => {
    setIsRecordPanelOpen(true);
    setIsMobileDetailOpen(true);
  };

  const handleCreateNote = () => {
    if (controller.isRecording) controller.stopRecording();
    controller.createBlankMeeting();
    setIsRecordPanelOpen(false);
    setIsMobileDetailOpen(true);
  };

  const detailContent = controller.activeMeeting ? (
    <NotetakerMeetingDetail
      meeting={controller.activeMeeting}
      onGenerate={(id) => void controller.generateNotes(id)}
      onDelete={(id) => controller.deleteMeeting(id)}
      onRename={(id, title) => controller.renameMeeting(id, title)}
      onToggleAction={(meetingId, actionId) => controller.toggleActionItem(meetingId, actionId)}
      onUpdateBlocks={(meetingId, blocks) => controller.updateNoteBlocks(meetingId, blocks)}
      onRemoteNote={(note) => controller.applyServerNote(note)}
      onBack={() => setIsMobileDetailOpen(false)}
    />
  ) : (
    <EmptyState
      icon={<NotebookPen />}
      title={t('Belum ada meeting dipilih')}
      description={t('Buat catatan baru atau rekam meeting, lalu pilih catatan di daftar untuk melihat ringkasannya.')}
      action={
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button onClick={handleCreateNote}>
            <NotebookPen />
            {t('Catatan baru')}
          </Button>
          <Button variant="outline" onClick={handleNew}>
            <Mic />
            {t('Rekam meeting')}
          </Button>
        </div>
      }
    />
  );

  const recorderOnly = isRecordPanelOpen && !controller.activeMeeting;

  const content = (
    <div className="flex min-h-0 flex-1 flex-col @3xl:flex-row">
      <div
        className={cn(
          'min-h-0 flex-1 flex-col',
          recorderOnly ? 'hidden' : isRecordPanelOpen ? 'hidden @4xl:flex' : 'flex',
        )}
      >
        {detailContent}
      </div>

      {isRecordPanelOpen && (
        <div className="flex min-h-0 flex-1 flex-col border-border/70 @4xl:w-[360px] @4xl:max-w-[360px] @4xl:flex-none @4xl:shrink-0 @4xl:border-l">
          <NotetakerRecordPanel
            controller={controller}
            onDone={() => {
              setIsRecordPanelOpen(false);
              setIsMobileDetailOpen(true);
            }}
            onBack={() => {
              setIsRecordPanelOpen(false);
              setIsMobileDetailOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );

  const workspaceBody = (
    <div className="@container flex min-h-0 flex-1">
      <aside className="hidden shrink-0 flex-col border-r @3xl:flex @3xl:w-64 @4xl:w-72">
        <NotetakerMeetingList
          meetings={controller.meetings}
          activeId={controller.activeMeetingId}
          onSelect={handleSelect}
          onNew={handleCreateNote}
          onRecord={handleNew}
        />
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <div
          className={cn(
            'min-h-0 flex-1 flex-col @3xl:hidden',
            isMobileDetailOpen ? 'hidden' : 'flex',
          )}
        >
          <NotetakerMeetingList
            meetings={controller.meetings}
            activeId={controller.activeMeetingId}
            onSelect={handleSelect}
            onNew={handleCreateNote}
            onRecord={handleNew}
          />
        </div>
        <div
          className={cn(
            'min-h-0 flex-1 flex-col',
            isMobileDetailOpen ? 'flex' : 'hidden @3xl:flex',
          )}
        >
          {content}
        </div>
      </main>
    </div>
  );

  if (isInline) {
    return <div className="flex h-full min-h-0 flex-col overflow-hidden">{workspaceBody}</div>;
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-background">
      <header
        className={cn(
          'flex shrink-0 items-center justify-between border-b border-border/70',
          LAYOUT_PAGE_SPACING.APP_BAR_HEIGHT,
          LAYOUT_PAGE_SPACING.HORIZONTAL,
        )}
      >
          <div className="flex items-center gap-2">
            <NotebookPen className="size-4 text-muted-foreground" />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold leading-tight">{t('Notetaker')}</h1>
              <p className="truncate text-2xs leading-tight text-muted-foreground">
                {t('Catatan meeting otomatis dari suara')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {controller.isRecording && (
              <span className="flex items-center gap-1.5 text-xs font-medium text-destructive-text">
                <span className="size-2 animate-pulse rounded-full bg-destructive" />
                {t('Merekam')}
              </span>
            )}
            <Button variant="ghost" size="icon-sm" onClick={handleClose} aria-label={t('Tutup')}>
              <X />
            </Button>
          </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{workspaceBody}</div>
    </div>
  );
}
