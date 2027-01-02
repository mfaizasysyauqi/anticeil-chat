import { useEffect, useState } from 'react';
import { Globe, Pause, Play, RefreshCw, Square, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  disconnectLocalChrome,
  getChromeLivePreviewState,
  runLocalChromeAction,
  setLocalChromePaused,
  subscribeChromeLivePreview,
  type ChromeLivePreviewState,
} from '@/shared/api/atlas-agent/chrome-browser-desktop';
import { useTranslation } from '@/core/i18n/index';

export function useChromeLivePreview() {
  const [state, setState] = useState<ChromeLivePreviewState | null>(() =>
    getChromeLivePreviewState(),
  );

  useEffect(() => {
    return subscribeChromeLivePreview(setState);
  }, []);

  return state;
}

export function ChromeLivePreviewPanel({
  preview,
  onClose,
}: {
  preview: ChromeLivePreviewState;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const cursorLeftPct = Math.max(
    2,
    Math.min(98, (preview.cursorX / (preview.viewportWidth || 1280)) * 100),
  );
  const cursorTopPct = Math.max(
    2,
    Math.min(98, (preview.cursorY / (preview.viewportHeight || 800)) * 100),
  );

  const handleTogglePause = async () => {
    setBusy(true);
    try {
      await setLocalChromePaused(!preview.paused);
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshFrame = async () => {
    setBusy(true);
    try {
      await runLocalChromeAction({ action: 'screenshot' });
    } finally {
      setBusy(false);
    }
  };

  const handleStop = async () => {
    setBusy(true);
    try {
      await disconnectLocalChrome();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex flex-col min-h-0 min-w-0 w-full md:basis-1/2 md:w-1/2 md:flex-1 overflow-hidden bg-card border-l border-border/80 animate-in slide-in-from-right-4 duration-200 select-none">
      {/* Header Bar */}
      <div className="h-12 shrink-0 border-b border-border flex items-center justify-between gap-2 px-3 bg-background">
        <div className="flex items-center gap-2 min-w-0">
          <span className="size-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <Globe className="size-4 text-primary shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-foreground truncate">
              {preview.title || t('Chrome Browser (Lokal)')}
            </div>
            <div className="text-[11px] text-muted-foreground truncate">
              {preview.url || 'about:blank'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={busy}
            onClick={handleTogglePause}
            className="gap-1 cursor-pointer"
          >
            {preview.paused ? <Play className="size-3" /> : <Pause className="size-3" />}
            <span>{preview.paused ? t('Lanjutkan') : t('Jeda')}</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={busy}
            onClick={handleRefreshFrame}
            title={t('Segarkan cuplikan')}
            className="size-7 cursor-pointer"
          >
            <RefreshCw className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={busy}
            onClick={handleStop}
            title={t('Tutup Chrome Otomatisasi')}
            className="size-7 text-destructive hover:text-destructive cursor-pointer"
          >
            <Square className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            title={t('Sembunyikan Preview')}
            className="size-7 cursor-pointer"
          >
            <X className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Live Viewport + Virtual Cursor Overlay */}
      <div className="flex-1 min-h-0 p-3 flex flex-col gap-2.5 overflow-hidden bg-background/60">
        <div className="relative flex-1 min-h-0 w-full rounded-xl overflow-hidden border border-border bg-[#09090b] flex items-center justify-center shadow-inner">
          {preview.frameBase64 ? (
            <div className="relative w-full h-full flex items-center justify-center">
              <img
                src={`data:image/jpeg;base64,${preview.frameBase64}`}
                alt={preview.title || 'Chrome Live Preview'}
                className="max-h-full max-w-full object-contain"
              />

              {/* Virtual Cursor + Action Pill */}
              <div
                style={{
                  left: `${cursorLeftPct}%`,
                  top: `${cursorTopPct}%`,
                  transform: 'translate(-4px, -3px)',
                }}
                className="pointer-events-none absolute z-20 transition-all duration-300 ease-out"
              >
                <div className="relative">
                  {preview.clicking && (
                    <span className="absolute -left-2 -top-2 size-6 rounded-full border-2 border-sky-400 bg-sky-400/30 animate-ping" />
                  )}
                  <svg viewBox="0 0 24 24" fill="none" className="size-6 drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]">
                    <path
                      d="M4.5 3.2 18.2 11.8l-5.8 1.5L9.8 19.3 4.5 3.2Z"
                      fill="#ffffff"
                      stroke="#09090b"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-muted-foreground">
              {t('Menunggu cuplikan layar Chrome...')}
            </div>
          )}

          {preview.actionLabel && (
            <div className="pointer-events-none absolute bottom-3 left-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/80 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md shadow-lg max-w-[85%]">
              <span className="size-1.5 rounded-full bg-sky-400 shrink-0" />
              <span className="truncate">{preview.actionLabel}</span>
            </div>
          )}
        </div>

        {/* Recent Steps Log */}
        {preview.steps.length > 0 && (
          <div className="shrink-0 rounded-lg border border-border/70 bg-background/80 p-2 max-h-24 overflow-y-auto custom-scrollbar space-y-1">
            {preview.steps.map((step, i) => (
              <div key={i} className="text-[11px] text-muted-foreground truncate">
                <span className="font-mono text-primary mr-1.5">{i + 1}.</span>
                {step}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
