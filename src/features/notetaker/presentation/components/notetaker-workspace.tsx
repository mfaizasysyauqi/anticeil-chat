import { useEffect, useRef, useState } from 'react';
import { Mic, NotebookPen, X } from 'lucide-react';
import { translate, useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils';
import { useNotetaker } from '@/features/notetaker/presentation/hooks/use-notetaker';
import { NotetakerMeetingList } from '@/features/notetaker/presentation/components/notetaker-meeting-list';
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
      if (!controller.isRecording) controller.setActiveMeetingId(null);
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
  const closeRef = useRef(handleClose);
  closeRef.current = handleClose;

  useEffect(() => {
    if (isInline) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isInline]);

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
    if (!controller.isRecording) controller.setActiveMeetingId(null);
    setIsRecordPanelOpen(true);
    setIsMobileDetailOpen(true);
  };

  const content = isRecordPanelOpen ? (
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
  ) : controller.activeMeeting ? (
    <NotetakerMeetingDetail
      meeting={controller.activeMeeting}
      onGenerate={(id) => void controller.generateNotes(id)}
      onDelete={(id) => controller.deleteMeeting(id)}
      onRename={(id, title) => controller.renameMeeting(id, title)}
      onToggleAction={(meetingId, actionId) => controller.toggleActionItem(meetingId, actionId)}
      onBack={() => setIsMobileDetailOpen(false)}
    />
  ) : (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
      <div className="flex size-16 items-center justify-center rounded-3xl bg-muted/40">
        <NotebookPen className="size-8 text-muted-foreground" />
      </div>
      <h2 className="text-base font-semibold">{t('Belum ada meeting dipilih')}</h2>
      <p className="max-w-sm text-xs text-muted-foreground">
        {t('Rekam meeting baru atau pilih catatan di daftar untuk melihat ringkasannya.')}
      </p>
      <Button onClick={handleNew}>
        <Mic />
        {t('Rekam meeting baru')}
      </Button>
    </div>
  );

  const workspaceBody = (
    <div className="flex min-h-0 flex-1">
      <aside className="hidden w-72 shrink-0 flex-col border-r md:flex">
        <NotetakerMeetingList
          meetings={controller.meetings}
          activeId={controller.activeMeetingId}
          onSelect={handleSelect}
          onNew={handleNew}
        />
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <div className={cn('min-h-0 flex-1 flex-col md:hidden', isMobileDetailOpen ? 'hidden' : 'flex')}>
          <NotetakerMeetingList
            meetings={controller.meetings}
            activeId={controller.activeMeetingId}
            onSelect={handleSelect}
            onNew={handleNew}
          />
        </div>
        <div className={cn('min-h-0 flex-1 flex-col', isMobileDetailOpen ? 'flex' : 'hidden md:flex')}>
          {content}
        </div>
      </main>
    </div>
  );

  if (isInline) {
    return <div className="flex h-full min-h-0 flex-col overflow-hidden">{workspaceBody}</div>;
  }

  return (
    <div className="fixed inset-0 z-[400] flex items-stretch justify-center overflow-hidden bg-background/80 backdrop-blur-sm md:p-6">
      <div className="flex h-full w-full max-w-6xl flex-col overflow-hidden border bg-background shadow-2xl md:rounded-2xl">
        <header className="flex h-14 shrink-0 items-center justify-between border-b px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <NotebookPen className="size-4" />
            </div>
            <div>
              <h1 className="text-sm font-semibold leading-tight">{t('Atlas Notetaker')}</h1>
              <p className="text-[11px] leading-tight text-muted-foreground">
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

        {workspaceBody}
      </div>
    </div>
  );
}
