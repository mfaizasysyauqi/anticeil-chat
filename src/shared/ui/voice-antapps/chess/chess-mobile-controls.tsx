import React from 'react';
import { Socket } from 'socket.io-client';
import { RotateCcw, Bot, Users, RefreshCw, Flag, ChevronDown, ChevronUp } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';

interface ChessMobileControlsProps {
  boardDimension: number;
  channelId: string;
  socket: Socket | null;
  gameMode: 'pvp' | 'vs-bot';
  setGameMode: (mode: 'pvp' | 'vs-bot') => void;
  botDifficulty: 'easy' | 'medium' | 'hard';
  setBotDifficulty: (difficulty: 'easy' | 'medium' | 'hard') => void;
  isCheckmate: boolean;
  isCheck: boolean;
  turn: string;
  moveHistory: string[];
  isGameOver: boolean;
  isBotThinking: boolean;
  onRotate: () => void;
  undoMove: () => void;
  resetGame: () => void;
  isHistoryExpanded: boolean;
  setIsHistoryExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  moveHistoryEndRef: React.RefObject<HTMLDivElement | null>;
}

export function ChessMobileControls({
  boardDimension,
  channelId,
  socket,
  gameMode,
  setGameMode,
  botDifficulty,
  setBotDifficulty,
  isCheckmate,
  isCheck,
  turn,
  moveHistory,
  isGameOver,
  isBotThinking,
  onRotate,
  undoMove,
  resetGame,
  isHistoryExpanded,
  setIsHistoryExpanded,
  moveHistoryEndRef,
}: ChessMobileControlsProps) {
  const { t } = useTranslation();

  return (
    <>
      <div
        style={{ width: boardDimension, maxWidth: '100%' }}
        className="xl:hidden flex flex-col gap-1.5 mt-2 pt-1.5 border-t border-border/80 shrink-0 transition-all"
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border">
            <button
              type="button"
              onClick={() => {
                setGameMode('vs-bot');
                toast.info(t('Mode Lawan Bot AI aktif'));
              }}
              className={cn(
                'flex items-center gap-1 px-2 py-1 rounded-md text-2xs font-semibold transition-all cursor-pointer',
                gameMode === 'vs-bot'
                  ? 'bg-warning/20 text-warning-text border border-warning/30'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Bot className="size-3" />
              <span>{t('Lawan Bot')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setGameMode('pvp');
                toast.info(t('Mode PvP Online aktif'));
                socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                  channelId,
                  action: 'CHESS_MODE_CHANGE',
                  payload: { mode: 'pvp' },
                });
              }}
              className={cn(
                'flex items-center gap-1 px-2 py-1 rounded-md text-2xs font-semibold transition-all cursor-pointer',
                gameMode === 'pvp'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Users className="size-3" />
              <span>{t('PvP')}</span>
            </button>
          </div>

          {gameMode === 'vs-bot' && (
            <div className="flex items-center gap-0.5 bg-muted/60 p-0.5 rounded-lg border border-border">
              {(['easy', 'medium', 'hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setBotDifficulty(diff)}
                  className={cn(
                    'px-1.5 py-0.5 text-xss font-medium rounded transition-all cursor-pointer',
                    botDifficulty === diff
                      ? 'bg-secondary text-secondary-foreground font-bold'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {diff === 'easy' ? t('Mudah') : diff === 'medium' ? t('Sedang') : t('Sulit')}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1">
            <Badge
              variant="outline"
              className={cn(
                'text-xss px-1.5 py-0 font-bold',
                isCheckmate
                  ? 'bg-destructive/20 text-destructive-text border-destructive/30'
                  : isCheck
                  ? 'bg-warning/20 text-warning-text border-warning/30 animate-pulse'
                  : 'bg-success/20 text-success-text border-success/30',
              )}
            >
              {isCheckmate
                ? t('Skakmat')
                : isCheck
                ? t('Skak! ({{turn}})', { turn })
                : t('Giliran: {{turn}}', { turn })}
            </Badge>
            <span className="text-xss text-muted-foreground font-mono">
              {t('{{count}} langkah', { count: moveHistory.length })}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={onRotate}
              className="h-7 px-2 text-2xs bg-card border-border hover:bg-muted cursor-pointer"
            >
              <RefreshCw className="size-3 mr-1" />
              {t('Putar')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={undoMove}
              disabled={isGameOver || moveHistory.length === 0 || isBotThinking}
              className="h-7 px-2 text-2xs bg-card border-border hover:bg-muted cursor-pointer"
            >
              <Flag className="size-3 mr-1" />
              {t('Undo')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={resetGame}
              className="h-7 px-2 text-2xs bg-card border-border hover:bg-muted cursor-pointer"
            >
              <RotateCcw className="size-3 mr-1" />
              {t('Reset')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsHistoryExpanded((prev) => !prev)}
              className="h-7 px-1.5 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {isHistoryExpanded ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
            </Button>
          </div>
        </div>
      </div>

      {isHistoryExpanded && (
        <div className="xl:hidden w-full max-h-24 overflow-y-auto bg-card border border-border rounded-lg p-2 mt-1 text-2xs font-mono custom-scrollbar">
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
            {moveHistory.map((mv, idx) => {
              if (idx % 2 === 0) {
                const stepNum = Math.floor(idx / 2) + 1;
                const nextMv = moveHistory[idx + 1] || '';
                return (
                  <div key={idx} className="flex gap-1 text-muted-foreground">
                    <span className="text-muted-foreground/70 w-4">{stepNum}.</span>
                    <span className="font-semibold text-foreground">{mv}</span>
                    {nextMv && <span className="text-muted-foreground">{nextMv}</span>}
                  </div>
                );
              }
              return null;
            })}
          </div>
          <div ref={moveHistoryEndRef} />
        </div>
      )}
    </>
  );
}
