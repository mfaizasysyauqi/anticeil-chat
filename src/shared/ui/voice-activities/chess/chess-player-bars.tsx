import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';

interface CapturedPieces {
  whiteLost: string[];
  blackLost: string[];
}

interface ChessTopPlayerBarProps {
  boardDimension: number;
  orientation: 'white' | 'black';
  topPlayerLabel: string;
  isBotThinking: boolean;
  capturedPieces: CapturedPieces;
}

export function ChessTopPlayerBar({
  boardDimension,
  orientation,
  topPlayerLabel,
  isBotThinking,
  capturedPieces,
}: ChessTopPlayerBarProps) {
  const { t } = useTranslation();

  return (
    <div
      style={{ width: boardDimension, maxWidth: '100%' }}
      className="flex items-center justify-between py-1 px-2.5 mb-1.5 rounded-lg bg-card border border-border text-2xs sm:text-xs shrink-0 shadow-xs transition-all"
    >
      <div className="flex items-center gap-1.5 truncate">
        <span
          className={cn(
            'size-2.5 sm:size-3 rounded-full shrink-0 border border-border',
            orientation === 'white'
              ? 'bg-chess-piece-dark'
              : 'bg-chess-piece-light',
          )}
        />
        <span className="font-semibold text-foreground truncate">{topPlayerLabel}</span>
        {isBotThinking && (
          <span className="text-xss text-warning-text animate-pulse font-mono shrink-0">
            {t('[berpikir...]')}
          </span>
        )}
      </div>
      <div className="flex gap-0.5 text-xs font-mono text-muted-foreground shrink-0">
        {orientation === 'white'
          ? capturedPieces.whiteLost.slice(0, 8).map((p, i) => <span key={i}>{p}</span>)
          : capturedPieces.blackLost.slice(0, 8).map((p, i) => <span key={i}>{p}</span>)}
      </div>
    </div>
  );
}

interface ChessBottomPlayerBarProps {
  boardDimension: number;
  orientation: 'white' | 'black';
  bottomPlayerLabel: string;
  capturedPieces: CapturedPieces;
}

export function ChessBottomPlayerBar({
  boardDimension,
  orientation,
  bottomPlayerLabel,
  capturedPieces,
}: ChessBottomPlayerBarProps) {
  return (
    <div
      style={{ width: boardDimension, maxWidth: '100%' }}
      className="flex items-center justify-between py-1 px-2.5 mt-1.5 rounded-lg bg-card border border-border text-2xs sm:text-xs shrink-0 shadow-xs transition-all"
    >
      <div className="flex items-center gap-1.5 truncate">
        <span
          className={cn(
            'size-2.5 sm:size-3 rounded-full shrink-0 border border-border',
            orientation === 'white'
              ? 'bg-chess-piece-light'
              : 'bg-chess-piece-dark',
          )}
        />
        <span className="font-semibold text-foreground truncate">{bottomPlayerLabel}</span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex gap-0.5 text-xs font-mono text-muted-foreground">
          {orientation === 'white'
            ? capturedPieces.blackLost.slice(0, 8).map((p, i) => <span key={i}>{p}</span>)
            : capturedPieces.whiteLost.slice(0, 8).map((p, i) => <span key={i}>{p}</span>)}
        </div>
      </div>
    </div>
  );
}
