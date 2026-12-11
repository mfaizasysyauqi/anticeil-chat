import { Sparkles } from 'lucide-react';

interface ChatInputOverlimitBannerProps {
  overBy: number;
  onOpenSubscription: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ChatInputOverlimitBanner({ overBy, onOpenSubscription, t }: ChatInputOverlimitBannerProps) {
  return (
    <div className="mt-1.5 flex items-center justify-between px-3 py-2 rounded-lg bg-card/95 border border-destructive/40 shadow-sm text-xs animate-in fade-in slide-in-from-top-1 select-none">
      <div className="flex items-center gap-2 min-w-0">
        <Sparkles className="w-4 h-4 text-primary shrink-0 animate-pulse" />
        <span className="text-muted-foreground font-medium truncate">
          {t('Kirim pesan lebih panjang dengan')}{' '}
          <button
            type="button"
            onClick={onOpenSubscription}
            className="text-primary font-bold hover:underline cursor-pointer inline-flex items-center gap-1"
          >
            Anticeil Pollen / Nectar / Royal
          </button>
          !
        </span>
      </div>
      <span className="font-mono font-bold text-destructive text-xs shrink-0 ml-2">-{overBy}</span>
    </div>
  );
}

export type { ChatInputOverlimitBannerProps };
