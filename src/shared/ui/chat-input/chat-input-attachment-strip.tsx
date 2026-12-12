import { Eye, EyeOff, FileText, Film, Music, Pencil, Trash2 } from 'lucide-react';
import { cn } from '@/shared/utils/index';

interface StagedAttachment {
  name: string;
  size?: string;
  url?: string;
  type?: string;
  isSpoiler?: boolean;
}

interface ChatInputAttachmentStripProps {
  attachments: StagedAttachment[];
  editingIndex: number | null;
  editingName: string;
  setEditingIndex: (index: number | null) => void;
  setEditingName: (name: string) => void;
  onRemove: (index: number) => void;
  onToggleSpoiler: (index: number) => void;
  onSaveRename: (index: number) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

function isImageAttachment(att: StagedAttachment): boolean {
  return att.type === 'image' || Boolean(att.url?.match(/\.(jpeg|jpg|gif|png|webp|svg)($|\?)/i));
}

function isVideoAttachment(att: StagedAttachment): boolean {
  return att.type === 'video' || Boolean(att.url?.match(/\.(mp4|webm|mov)($|\?)/i));
}

function isAudioAttachment(att: StagedAttachment): boolean {
  return att.type === 'audio' || att.type === 'voice-note';
}

export function ChatInputAttachmentStrip({
  attachments,
  editingIndex,
  editingName,
  setEditingIndex,
  setEditingName,
  onRemove,
  onToggleSpoiler,
  onSaveRename,
  t,
}: ChatInputAttachmentStripProps) {
  if (attachments.length === 0) return null;

  return (
    <div className="flex items-center gap-3 overflow-x-auto custom-scrollbar p-2 mb-2 max-w-full rounded-[14px] bg-muted/40 border border-border/60 animate-in slide-in-from-bottom-1">
      {attachments.map((att, idx) => {
        const isImage = isImageAttachment(att);
        const isVideo = isVideoAttachment(att);
        const isAudio = isAudioAttachment(att);

        return (
          <div
            key={idx}
            className="relative w-44 h-36 shrink-0 rounded-[12px] bg-card border border-border/80 shadow-xs flex flex-col justify-between overflow-hidden p-2 group hover:border-primary/50 transition-all select-none"
          >
            <div className="absolute top-2 right-2 flex items-center bg-background/90 backdrop-blur-md rounded-md p-0.5 border border-border/60 shadow-sm opacity-90 group-hover:opacity-100 transition-opacity z-20">
              <button
                type="button"
                onClick={() => onToggleSpoiler(idx)}
                className={cn(
                  'p-1 rounded transition-colors cursor-pointer',
                  att.isSpoiler
                    ? 'text-primary bg-primary/10'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted',
                )}
                title={att.isSpoiler ? t('Hapus Spoiler') : t('Tandai sebagai Spoiler')}
              >
                {att.isSpoiler ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingIndex(idx);
                  setEditingName(att.name);
                }}
                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                title={t('Ubah Nama Lampiran')}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onRemove(idx)}
                className="p-1 rounded text-destructive/80 hover:text-destructive hover:bg-destructive/20 transition-colors cursor-pointer"
                title={t('Hapus Lampiran')}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="w-full flex-1 min-h-0 flex items-center justify-center overflow-hidden rounded-md relative bg-muted/40">
              {isImage ? (
                <div className="w-full h-full relative flex items-center justify-center overflow-hidden">
                  <img
                    src={att.url}
                    alt={att.name}
                    className={cn('w-full h-full object-cover transition-all', att.isSpoiler && 'blur-md scale-105')}
                  />
                  {att.isSpoiler && (
                    <div className="absolute inset-0 bg-scrim/60 flex items-center justify-center">
                      <span className="text-xss font-black tracking-wider px-2 py-0.5 rounded bg-scrim text-scrim-foreground border border-scrim-border select-none">
                        {t('SPOILER')}
                      </span>
                    </div>
                  )}
                </div>
              ) : isVideo ? (
                <div className="w-full h-full relative flex items-center justify-center bg-surface-elevated">
                  <Film className="w-8 h-8 text-muted-foreground" />
                  {att.isSpoiler && (
                    <div className="absolute inset-0 bg-scrim/85 flex items-center justify-center">
                      <span className="text-xss font-black tracking-wider px-2 py-0.5 rounded bg-scrim text-scrim-foreground border border-scrim-border">
                        {t('SPOILER')}
                      </span>
                    </div>
                  )}
                </div>
              ) : isAudio ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-primary">
                  <Music className="w-8 h-8" />
                </div>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-muted-foreground">
                  <FileText className="w-8 h-8" />
                </div>
              )}
            </div>

            <div className="mt-1.5 w-full flex flex-col min-w-0">
              {editingIndex === idx ? (
                <input
                  type="text"
                  autoFocus
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onSaveRename(idx);
                    if (e.key === 'Escape') setEditingIndex(null);
                  }}
                  onBlur={() => onSaveRename(idx)}
                  className="w-full text-xs bg-muted border border-primary px-1.5 py-0.5 rounded outline-none text-foreground font-medium"
                />
              ) : (
                <div className="flex items-center justify-between gap-1 min-w-0">
                  <span className="font-semibold text-xs truncate text-foreground leading-tight" title={att.name}>
                    {att.name}
                  </span>
                  {att.size && (
                    <span className="text-xss text-muted-foreground shrink-0 leading-tight">{att.size}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export type { ChatInputAttachmentStripProps, StagedAttachment };
