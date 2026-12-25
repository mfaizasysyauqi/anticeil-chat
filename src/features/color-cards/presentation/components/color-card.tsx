import { cn } from '@/shared/utils';

export interface CardFace {
  color?: string;
  value: number | string;
}

export const CARD_COLOR_HEX: Record<string, string> = {
  red: '#ef4444',
  yellow: '#f59e0b',
  green: '#22c55e',
  blue: '#3b82f6',
  wild: '#334155',
};

const VALUE_LABELS: Record<string, string> = {
  skip: '⊘',
  reverse: '⇄',
  draw_two: '+2',
  wild: '★',
  wild_draw_four: '+4',
};

export function cardValueLabel(value: number | string): string {
  return VALUE_LABELS[String(value)] ?? String(value);
}

export function cardFaceHex(card: CardFace): string {
  return CARD_COLOR_HEX[card.color ?? 'wild'] ?? '#64748b';
}

export function ColorCard({
  card,
  playable = true,
  compact = false,
  large = false,
  onClick,
}: {
  card: CardFace;
  playable?: boolean;
  compact?: boolean;
  large?: boolean;
  onClick?: () => void;
}) {
  const wild = card.color === 'wild' || card.color === undefined;
  const hex = cardFaceHex(card);
  const label = cardValueLabel(card.value);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-label={`Kartu ${label}`}
      className={cn(
        'relative shrink-0 overflow-hidden rounded-lg border-2 border-white/85 shadow-md transition-transform',
        compact ? 'h-12 w-8' : large ? 'h-24 w-16' : 'h-20 w-13',
        onClick && playable && 'cursor-pointer hover:-translate-y-1.5',
        !playable && 'opacity-45 saturate-50',
      )}
      style={{ backgroundColor: wild ? '#111827' : hex }}
    >
      {wild ? (
        <span className="absolute inset-1 grid grid-cols-2 grid-rows-2 overflow-hidden rounded-sm">
          {['#ef4444', '#f59e0b', '#22c55e', '#3b82f6'].map((color) => (
            <span key={color} style={{ backgroundColor: color }} />
          ))}
        </span>
      ) : (
        <span className="absolute inset-[10%] -rotate-[18deg] rounded-full bg-white/90" />
      )}

      <span
        className={cn(
          'relative flex h-full w-full items-center justify-center font-black',
          compact ? 'text-[10px]' : large ? 'text-lg' : 'text-sm',
        )}
        style={{ color: wild ? '#f8fafc' : hex }}
      >
        {label}
      </span>

      {!compact && (
        <>
          <span className="absolute left-1 top-0.5 text-2xs font-bold text-white/90">{label}</span>
          <span className="absolute bottom-0.5 right-1 rotate-180 text-2xs font-bold text-white/90">
            {label}
          </span>
        </>
      )}
    </button>
  );
}

export function ColorCardBack({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/70 bg-gradient-to-br from-zinc-700 via-zinc-800 to-zinc-950 shadow-sm',
        className,
      )}
      aria-hidden
    >
      <span className="h-1/2 w-1/2 rotate-45 rounded-[3px] border border-white/15 bg-white/5" />
    </div>
  );
}
