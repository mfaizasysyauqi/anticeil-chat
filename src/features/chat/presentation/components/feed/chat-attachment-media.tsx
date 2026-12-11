import { useState } from 'react';
import { Download, Eye, EyeOff, Paperclip, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import { useCachedMedia } from '@/shared/media/media-vault';
import type { ColonyAttachment } from '@/features/chat/domain/entities/chat-types';
import type { SensitiveAction, SensitiveLevel } from '@/features/user-settings/lib/permissions-evaluator';
import { VoiceNotePlayer } from '@/features/chat/presentation/components/feed/voice-note-player';

export interface ChatAttachmentMediaProps {
  att: ColonyAttachment;
  t: (key: string, params?: Record<string, any>) => string;
  filterDecision?: { sensitivity: SensitiveLevel | null; action: SensitiveAction };
}

export function ChatAttachmentMedia({ att, t, filterDecision }: ChatAttachmentMediaProps) {
  const { displayUrl, isLocalCached, isExpired, isDownloading, downloadNow } = useCachedMedia(att);
  const [revealedSensitive, setRevealedSensitive] = useState(false);

  const renderExpiredBadge = () => (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-muted/40 border border-dashed border-border/60 text-xs text-muted-foreground select-none">
      <Paperclip className="w-3.5 h-3.5 shrink-0 opacity-70" />
      <span className="italic">{t('Media telah kedaluwarsa')}</span>
      {att.name && (
        <span className="text-2xs opacity-70 truncate max-w-[180px]">
          • {att.name}
        </span>
      )}
    </div>
  );

  if (att.type === 'audio' || att.type === 'voice-note') {
    return (
      <VoiceNotePlayer
        attachment={att}
        url={att.url}
        name={att.name}
        duration={att.duration}
      />
    );
  }

  if (filterDecision?.action === 'block' && (att.type === 'image' || att.type === 'video')) {
    return (
      <div className="inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-destructive/10 border border-destructive/30 text-xs text-destructive-text select-none max-w-sm">
        <ShieldAlert className="w-4 h-4 shrink-0 text-destructive-text" />
        <div className="min-w-0">
          <div className="font-semibold text-2xs text-destructive-text">
            {filterDecision.sensitivity === 'graphic'
              ? t('Media grafis diblokir oleh Filter Konten')
              : t('Media dewasa diblokir oleh Filter Konten')}
          </div>
          <div className="text-xss text-destructive-text/80">
            {t('Ubah pengaturan di Izin Pesan > Filter Konten bila perlu.')}
          </div>
        </div>
      </div>
    );
  }

  if (isExpired) {
    return renderExpiredBadge();
  }

  const shouldBlur = filterDecision?.action === 'blur' && !revealedSensitive;

  if (att.type === 'image') {
    if (!displayUrl) {
      return isDownloading ? (
        <div className="w-52 h-36 rounded-md border border-border/60 bg-muted/40 animate-pulse" />
      ) : (
        renderExpiredBadge()
      );
    }
    return (
      <div className="relative inline-block overflow-hidden rounded-md border border-border/60">
        <img
          src={displayUrl}
          alt={att.name}
          className={cn(
            'max-h-60 rounded-md object-cover transition-all duration-200',
            shouldBlur && 'blur-2xl scale-105 select-none pointer-events-none',
          )}
        />
        {filterDecision?.action === 'blur' && (
          <button
            type="button"
            onClick={() => setRevealedSensitive((v) => !v)}
            className={cn(
              'cursor-pointer transition-all flex items-center gap-1.5 text-xs font-semibold',
              shouldBlur
                ? 'absolute inset-0 bg-scrim/75 backdrop-blur-xs text-scrim-foreground justify-center px-3'
                : 'absolute top-2 right-2 bg-scrim/85 hover:bg-scrim text-scrim-foreground px-2 py-1 rounded-md text-xss',
            )}
          >
            {shouldBlur ? <Eye className="w-4 h-4 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
            <span>
              {shouldBlur
                ? t('Konten Sensitif — Klik untuk Tampilkan')
                : t('Sembunyikan')}
            </span>
          </button>
        )}
      </div>
    );
  }

  if (att.type === 'video') {
    if (!displayUrl) {
      return isDownloading ? (
        <div className="w-64 h-40 rounded-md border border-border/60 bg-muted/40 animate-pulse" />
      ) : (
        renderExpiredBadge()
      );
    }
    return (
      <div className="relative inline-block overflow-hidden rounded-md border border-border/60">
        <video
          src={displayUrl}
          controls={!shouldBlur}
          preload="metadata"
          className={cn(
            'max-h-72 max-w-md rounded-md transition-all duration-200',
            shouldBlur && 'blur-2xl scale-105 pointer-events-none',
          )}
        />
        {filterDecision?.action === 'blur' && (
          <button
            type="button"
            onClick={() => setRevealedSensitive((v) => !v)}
            className={cn(
              'cursor-pointer transition-all flex items-center gap-1.5 text-xs font-semibold',
              shouldBlur
                ? 'absolute inset-0 bg-scrim/75 backdrop-blur-xs text-scrim-foreground justify-center px-3'
                : 'absolute top-2 right-2 bg-scrim/85 hover:bg-scrim text-scrim-foreground px-2 py-1 rounded-md text-xss',
            )}
          >
            {shouldBlur ? <Eye className="w-4 h-4 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
            <span>
              {shouldBlur
                ? t('Video Sensitif — Klik untuk Tampilkan')
                : t('Sembunyikan')}
            </span>
          </button>
        )}
      </div>
    );
  }

  const handleDownloadFile = async () => {
    const targetUrl = displayUrl || (await downloadNow());
    if (!targetUrl) {
      toast.error(t('Media telah kedaluwarsa'));
      return;
    }
    const a = document.createElement('a');
    a.href = targetUrl;
    a.download = att.name || 'file';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <button
      type="button"
      onClick={() => {
        handleDownloadFile().catch(() => undefined);
      }}
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-muted/60 hover:bg-muted/80 border border-border/40 text-xs transition-colors cursor-pointer"
      title={isLocalCached ? t('Tersimpan di perangkat') : t('Unduh & simpan lokal')}
    >
      <Paperclip className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
      <span className="truncate max-w-[220px]">{att.name}</span>
      {att.size && <span className="text-xss text-muted-foreground shrink-0">({att.size})</span>}
      <Download
        className={cn(
          'w-3.5 h-3.5 shrink-0',
          isDownloading
            ? 'animate-bounce text-primary'
            : isLocalCached
            ? 'text-success-text'
            : 'text-muted-foreground',
        )}
      />
    </button>
  );
}
