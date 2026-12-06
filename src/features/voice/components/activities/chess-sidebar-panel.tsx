import React from 'react';
import { Socket } from 'socket.io-client';
import {
  RotateCcw,
  Bot,
  Users,
  Trophy,
  RefreshCw,
  Flag,
  UserCheck,
  ListOrdered,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';

export interface PlayerSeat {
  id: string;
  name: string;
  avatar?: string | null;
}

export interface ChessSidebarPanelProps {
  isCheckmate: boolean;
  isDraw: boolean;
  isCheck: boolean;
  turn: string;
  gameMode: 'pvp' | 'vs-bot';
  setGameMode: (m: 'pvp' | 'vs-bot') => void;
  socket: Socket | null;
  channelId: string;
  isFreePlay: boolean;
  setIsFreePlay: (v: boolean | ((prev: boolean) => boolean)) => void;
  whitePlayer: PlayerSeat | null;
  blackPlayer: PlayerSeat | null;
  myId: string;
  claimSeat: (role: 'white' | 'black') => void;
  botDifficulty: 'easy' | 'medium' | 'hard';
  setBotDifficulty: (d: 'easy' | 'medium' | 'hard') => void;
  moveHistory: string[] | readonly string[];
  moveHistoryEndRef: React.RefObject<HTMLDivElement | null>;
  resetGame: () => void;
  setOrientation: React.Dispatch<React.SetStateAction<'white' | 'black'>>;
  undoMove: () => void;
  isGameOver: boolean;
  isBotThinking: boolean;
}

export function ChessSidebarPanel({
  isCheckmate,
  isDraw,
  isCheck,
  turn,
  gameMode,
  setGameMode,
  socket,
  channelId,
  isFreePlay,
  setIsFreePlay,
  whitePlayer,
  blackPlayer,
  myId,
  claimSeat,
  botDifficulty,
  setBotDifficulty,
  moveHistory,
  moveHistoryEndRef,
  resetGame,
  setOrientation,
  undoMove,
  isGameOver,
  isBotThinking,
}: ChessSidebarPanelProps) {
  const { t } = useTranslation();
  return (
    <div className="hidden xl:flex w-76 2xl:w-84 flex-col gap-3 rounded-xl bg-card border border-border p-3.5 shrink-0 max-h-[min(540px,calc(100vh-40px))] overflow-y-auto custom-scrollbar">
      {/* Title & Live Status */}
      <div className="flex items-center justify-between border-b border-border/80 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-md bg-warning/10 text-warning-text border border-warning/20">
            <Trophy className="size-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm tracking-tight text-foreground">{t('Anticeil Chess')}</h3>
            <p className="text-[10px] text-muted-foreground">{t('Multiplayer Voice Activity')}</p>
          </div>
        </div>
        <Badge
          variant="outline"
          className={cn(
            'text-[10px] uppercase font-bold',
            isCheckmate
              ? 'bg-destructive/20 text-destructive-text border-destructive/30'
              : isCheck
              ? 'bg-warning/20 text-warning-text border-warning/30 animate-pulse'
              : 'bg-success/20 text-success-text border-success/30',
          )}
        >
          {isCheckmate
            ? t('Skakmat!')
            : isDraw
            ? t('Remis')
            : isCheck
            ? t('Skak! ({{turn}})', { turn })
            : t('Giliran: {{turn}}', { turn })}
        </Badge>
      </div>

      {/* Mode Selector (PvP Realtime vs Local Bot) */}
      <div className="space-y-1">
        <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
          {t('Mode Permainan')}
        </label>
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-muted/60 rounded-lg border border-border">
          <button
            onClick={() => {
              setGameMode('pvp');
              socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                channelId,
                action: 'CHESS_MODE_CHANGE',
                payload: { mode: 'pvp' },
              });
            }}
            className={cn(
              'flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer',
              gameMode === 'pvp'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted',
            )}
          >
            <Users className="size-3.5" />
            <span>{t('PvP Online')}</span>
          </button>
          <button
            onClick={() => {
              setGameMode('vs-bot');
              setOrientation('white');
              socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                channelId,
                action: 'CHESS_MODE_CHANGE',
                payload: { mode: 'vs-bot' },
              });
            }}
            className={cn(
              'flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer',
              gameMode === 'vs-bot'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted',
            )}
          >
            <Bot className="size-3.5" />
            <span>{t('Lawan Bot')}</span>
          </button>
        </div>
      </div>

      {/* PvP Player Seat Selection */}
      {gameMode === 'pvp' && (
        <div className="space-y-2 p-2.5 rounded-lg bg-muted/40 border border-border/80">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              <UserCheck className="size-3" />
              {t('Kursi Pemain')}
            </span>
            <button
              onClick={() => {
                const next = !isFreePlay;
                setIsFreePlay(next);
                socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                  channelId,
                  action: 'CHESS_TOGGLE_FREEPLAY',
                  payload: { isFreePlay: next },
                });
              }}
              className="text-[10px] text-muted-foreground hover:text-foreground underline cursor-pointer"
            >
              {isFreePlay ? t('Bebas (Siapa Saja)') : t('Terkunci')}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => claimSeat('white')}
              className={cn(
                'h-7 text-[11px] gap-1 justify-start px-2 cursor-pointer',
                whitePlayer?.id === myId
                  ? 'border-primary text-primary bg-primary/10'
                  : 'bg-background border-border text-foreground',
              )}
            >
              <span className="size-2 rounded-full bg-chess-piece-light border border-border shrink-0" />
              <span className="truncate">{whitePlayer ? whitePlayer.name : t('Ambil Putih')}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => claimSeat('black')}
              className={cn(
                'h-7 text-[11px] gap-1 justify-start px-2 cursor-pointer',
                blackPlayer?.id === myId
                  ? 'border-primary text-primary bg-primary/10'
                  : 'bg-background border-border text-foreground',
              )}
            >
              <span className="size-2 rounded-full bg-chess-piece-dark border border-border shrink-0" />
              <span className="truncate">{blackPlayer ? blackPlayer.name : t('Ambil Hitam')}</span>
            </Button>
          </div>
        </div>
      )}

      {/* Bot Difficulty Selector if vs-bot */}
      {gameMode === 'vs-bot' && (
        <div className="space-y-1">
          <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
            {t('Tingkat Kesulitan Bot')}
          </label>
          <div className="grid grid-cols-3 gap-1">
            {(['easy', 'medium', 'hard'] as const).map((diff) => (
              <button
                key={diff}
                onClick={() => setBotDifficulty(diff)}
                className={cn(
                  'py-1 text-[11px] font-bold rounded capitalize border transition-all cursor-pointer',
                  botDifficulty === diff
                    ? 'bg-secondary text-secondary-foreground border-border'
                    : 'bg-muted/40 text-muted-foreground border-border/80 hover:text-foreground',
                )}
              >
                {diff === 'easy' ? t('Mudah') : diff === 'medium' ? t('Sedang') : t('Sulit')}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Move History Notation */}
      <div className="space-y-1 flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
          <span className="flex items-center gap-1">
            <ListOrdered className="size-3" />
            {t('Riwayat Langkah')}
          </span>
          <span className="font-mono">{t('{{count}} langkah', { count: moveHistory.length })}</span>
        </div>
        <div className="h-28 2xl:h-36 overflow-y-auto bg-muted/40 border border-border/80 rounded-lg p-2 text-xs font-mono custom-scrollbar">
          {moveHistory.length === 0 ? (
            <span className="text-muted-foreground/70 italic">{t('Belum ada langkah...')}</span>
          ) : (
            <div className="grid grid-cols-2 gap-x-2 gap-y-1">
              {moveHistory.map((mv, idx) => {
                if (idx % 2 === 0) {
                  const stepNum = Math.floor(idx / 2) + 1;
                  const nextMv = moveHistory[idx + 1] || '';
                  return (
                    <div key={idx} className="flex gap-1.5 text-muted-foreground">
                      <span className="text-muted-foreground/70 w-4">{stepNum}.</span>
                      <span className="font-semibold text-foreground">{mv}</span>
                      {nextMv && <span className="text-muted-foreground">{nextMv}</span>}
                    </div>
                  );
                }
                return null;
              })}
              <div ref={moveHistoryEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-border/80">
        <Button
          variant="outline"
          size="sm"
          onClick={resetGame}
          className="text-xs gap-1 h-8 bg-background border-border hover:bg-muted cursor-pointer"
        >
          <RotateCcw className="size-3.5" />
          {t('Reset')}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setOrientation((prev) => (prev === 'white' ? 'black' : 'white'))}
          className="text-xs gap-1 h-8 bg-background border-border hover:bg-muted cursor-pointer"
        >
          <RefreshCw className="size-3.5" />
          {t('Putar')}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={undoMove}
          disabled={isGameOver || moveHistory.length === 0 || isBotThinking}
          className="text-xs gap-1 h-8 bg-background border-border hover:bg-muted cursor-pointer"
        >
          <Flag className="size-3.5" />
          {t('Undo')}
        </Button>
      </div>
    </div>
  );
}
