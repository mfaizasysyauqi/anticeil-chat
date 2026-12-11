import React, { useMemo } from 'react';
import { Socket } from 'socket.io-client';
import { Chess, Square } from 'chess.js';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import type { PlayerSeat } from '@/features/voice/presentation/components/activities/chess-sidebar-panel';

export interface UseChessGameControlsParams {
  game: Chess;
  gameMode: 'pvp' | 'vs-bot';
  socket: Socket | null;
  channelId: string;
  selectedSquare: Square | null;
  setGame: (game: Chess) => void;
  setGameFen: (fen: string) => void;
  setMoveHistory: (history: string[]) => void;
  setSelectedSquare: (square: Square | null) => void;
  myId: string;
  myName: string;
  currentUser?: any;
  setWhitePlayer: (player: PlayerSeat) => void;
  setBlackPlayer: (player: PlayerSeat) => void;
  setOrientation: (orientation: 'white' | 'black') => void;
}

export function useChessGameControls({
  game,
  gameMode,
  socket,
  channelId,
  selectedSquare,
  setGame,
  setGameFen,
  setMoveHistory,
  setSelectedSquare,
  myId,
  myName,
  currentUser,
  setWhitePlayer,
  setBlackPlayer,
  setOrientation,
}: UseChessGameControlsParams) {
  const { t } = useTranslation();

  const squareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};

    if (selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: 'hsl(var(--warning) / 0.45)',
        boxShadow: 'inset 0 0 0 2px hsl(var(--warning))',
      };

      const validMoves = game.moves({ square: selectedSquare, verbose: true });
      for (const m of validMoves) {
        const isTargetOccupied = !!game.get(m.to as Square);
        styles[m.to] = {
          background: isTargetOccupied
            ? 'radial-gradient(circle, hsl(var(--destructive) / 0.65) 80%, transparent 80%)'
            : 'radial-gradient(circle, hsl(var(--foreground) / 0.45) 24%, transparent 24%)',
          borderRadius: '50%',
          cursor: 'pointer',
        };
      }
    }

    return styles;
  }, [selectedSquare, game]);

  const resetGame = () => {
    const newGame = new Chess();
    setGame(newGame);
    setGameFen(newGame.fen());
    setMoveHistory([]);
    setSelectedSquare(null);
    if (gameMode === 'pvp') {
      socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId,
        action: 'CHESS_RESET',
        payload: {},
      });
    }
    toast.success(t('Papan catur diatur ulang.'));
  };

  const undoMove = () => {
    const gameCopy = new Chess(game.fen());
    if (gameMode === 'vs-bot') {
      gameCopy.undo();
      gameCopy.undo();
    } else {
      gameCopy.undo();
    }
    setGame(gameCopy);
    setGameFen(gameCopy.fen());
    setSelectedSquare(null);
    const updatedHistory = gameCopy.history();
    setMoveHistory(updatedHistory);

    if (gameMode === 'pvp') {
      socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId,
        action: 'CHESS_UNDO',
        payload: {
          fen: gameCopy.fen(),
          history: updatedHistory,
        },
      });
    }
  };

  const claimSeat = (role: 'white' | 'black') => {
    const player: PlayerSeat = {
      id: myId,
      name: myName,
      avatar: currentUser?.imageUrl || null,
    };

    if (role === 'white') {
      setWhitePlayer(player);
      setOrientation('white');
    } else {
      setBlackPlayer(player);
      setOrientation('black');
    }

    if (gameMode === 'pvp') {
      socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId,
        action: 'CHESS_CLAIM_ROLE',
        payload: { role, player },
      });
    }
    toast.success(
      t('Anda bermain sebagai {{color}}', {
        color: role === 'white' ? t('Putih') : t('Hitam'),
      }),
    );
  };

  return {
    squareStyles,
    resetGame,
    undoMove,
    claimSeat,
  };
}
