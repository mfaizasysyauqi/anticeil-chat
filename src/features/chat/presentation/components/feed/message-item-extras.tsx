import { Flag } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/ui/dialog';
import { cn } from '@/shared/utils/index';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
import type { ColonyMessage } from '@/features/chat/domain/entities/chat-types';

type Translator = (key: string, params?: Record<string, any>) => string;

export function MessageReactions({
  msg,
  currentUser,
  onToggleReaction,
  t,
}: {
  msg: ColonyMessage;
  currentUser: any;
  onToggleReaction: (messageId: string, emoji: string, opts?: { isSuper?: boolean }) => void;
  t: Translator;
}) {
  const hasReactions =
    (msg.reactions && Object.keys(msg.reactions).length > 0) ||
    (msg.superReactions && Object.keys(msg.superReactions).length > 0);
  if (!hasReactions) return null;
  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {Object.entries(msg.superReactions || {}).map(([emoji, userIds]) => {
        const isReacted = userIds.includes(currentUser?.id || 'me');
        return (
          <button
            key={`super-${emoji}`}
            onClick={() => onToggleReaction(msg.id, emoji, { isSuper: true })}
            title={t('Super Reaction')}
            className={cn(
              'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs border transition-all cursor-pointer shadow-xs',
              isReacted
                ? 'bg-gradient-to-r from-amber-500/25 via-primary/25 to-fuchsia-500/25 border-primary text-foreground font-bold ring-1 ring-primary/40 animate-pulse'
                : 'bg-gradient-to-r from-amber-500/10 to-primary/10 border-primary/40 text-foreground/90 hover:from-amber-500/20 hover:to-primary/20',
            )}
          >
            <span className="text-xss">⚡</span>
            <span>{emoji}</span>
            <span className="text-2xs font-bold">{userIds.length}</span>
          </button>
        );
      })}
      {Object.entries(msg.reactions || {}).map(([emoji, userIds]) => {
        const isReacted = userIds.includes(currentUser?.id || 'me');
        return (
          <button
            key={emoji}
            onClick={() => onToggleReaction(msg.id, emoji)}
            className={cn(
              'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs border transition-colors cursor-pointer',
              isReacted
                ? 'bg-primary/15 border-primary/40 text-primary font-medium'
                : 'bg-muted/50 border-border/50 text-muted-foreground hover:bg-muted',
            )}
          >
            <span>{emoji}</span>
            <span className="text-2xs font-semibold">{userIds.length}</span>
          </button>
        );
      })}
    </div>
  );
}

export function MessageReportDialog({
  msg,
  activeColony,
  t,
  isReportDialogOpen,
  setIsReportDialogOpen,
  reportReason,
  setReportReason,
  isSubmittingReport,
  setIsSubmittingReport,
}: {
  msg: ColonyMessage;
  activeColony?: any;
  t: Translator;
  isReportDialogOpen: boolean;
  setIsReportDialogOpen: (open: boolean) => void;
  reportReason: string;
  setReportReason: (reason: string) => void;
  isSubmittingReport: boolean;
  setIsSubmittingReport: (submitting: boolean) => void;
}) {
  return (
    <Dialog open={isReportDialogOpen} onOpenChange={setIsReportDialogOpen}>
      <DialogContent size="sm" className="bg-background border-border text-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-warning-text">
            <Flag className="w-4 h-4" />
            <span>{t('Laporkan Pesan')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Laporan Anda akan dikirim ke moderator colony untuk ditinjau.')}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-1">
          <textarea
            rows={3}
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder={t('Jelaskan alasan pelanggaran...')}
            className="w-full rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" size="sm" onClick={() => setIsReportDialogOpen(false)}>
            {t('Batal')}
          </Button>
          <Button
            variant="destructive"
            size="sm"
            disabled={isSubmittingReport || !reportReason.trim()}
            onClick={async () => {
              setIsSubmittingReport(true);
              try {
                await colonyApi.reportMessage(msg.id, {
                  reason: reportReason.trim(),
                  channelId: msg.channelId,
                  colonyId: activeColony?.id,
                  content: msg.content,
                  senderId: msg.senderId,
                  senderName: msg.senderName,
                });
                setIsReportDialogOpen(false);
                toast.success(t('Laporan pesan dikirim ke moderator. 🛡️'));
              } catch (err: any) {
                toast.error(err?.message || t('Gagal mengirim laporan pesan.'));
              } finally {
                setIsSubmittingReport(false);
              }
            }}
          >
            {isSubmittingReport ? t('Mengirim...') : t('Kirim Laporan')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
