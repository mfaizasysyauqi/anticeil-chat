import { useEffect } from 'react';
import { Socket } from 'socket.io-client';
import { Chess, Square } from 'chess.js';
import confetti from 'canvas-confetti';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import type { PlayerSeat } from '@/shared/ui/voice-activities/chess-sidebar-panel';

interface UseChessSocketSyncOptions {
  socket: Socket | null;
  channelId: string;
  currentUserName?: string;
  game: Chess;
  whitePlayer: PlayerSeat | null;
  blackPlayer: PlayerSeat | null;
  setGame: (game: Chess) => void;
  setGameFen: (fen: string) => void;
  setMoveHistory: (history: string[]) => void;
  setSelectedSquare: (square: Square | null) => void;
  setWhitePlayer: (player: PlayerSeat | null) => void;
  setBlackPlayer: (player: PlayerSeat | null) => void;
  setGameMode: (mode: 'pvp' | 'vs-bot') => void;
  setIsFreePlay: (isFreePlay: boolean) => void;
}

export function useChessSocketSync({
  socket,
  channelId,
  currentUserName,
  game,
  whitePlayer,
  blackPlayer,
  setGame,
  setGameFen,
  setMoveHistory,
  setSelectedSquare,
  setWhitePlayer,
  setBlackPlayer,
  setGameMode,
  setIsFreePlay,
}: UseChessSocketSyncOptions) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!socket) return;

    socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId,
      action: 'CHESS_QUERY_STATE',
      payload: {},
    });

    const handleRemoteActivityEvent = (data: { action: string; payload?: any; fromSocketId?: string; channelId?: string }) => {
      if (!data) return;
      if (data.channelId && data.channelId !== channelId) return;

      if (data.action === 'CHESS_MOVE' && data.payload?.fen) {
        try {
          const newGame = new Chess(data.payload.fen);
          setGame(newGame);
          setGameFen(data.payload.fen);
          setMoveHistory(Array.isArray(data.payload.history) ? data.payload.history : newGame.history());
          setSelectedSquare(null);

          if (data.payload.playerName && data.payload.playerName !== currentUserName) {
            toast.info(t('{{player}} telah melangkah.', { player: data.payload.playerName }));
          }

          if (newGame.isCheckmate()) {
            confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
            toast.success(t('Skakmat! Permainan selesai.'));
          }
        } catch (err) {
          console.error('Failed to parse remote chess move', err);
        }
      } else if (data.action === 'CHESS_SYNC_STATE' && data.payload?.fen) {
        try {
          const syncGame = new Chess(data.payload.fen);
          setGame(syncGame);
          setGameFen(data.payload.fen);
          setSelectedSquare(null);
          if (Array.isArray(data.payload.history)) {
            setMoveHistory(data.payload.history);
          }
          if (data.payload.whitePlayer !== undefined) setWhitePlayer(data.payload.whitePlayer);
          if (data.payload.blackPlayer !== undefined) setBlackPlayer(data.payload.blackPlayer);
        } catch (err) {
          console.error('Failed to sync remote chess state', err);
        }
      } else if (data.action === 'CHESS_RESET') {
        const resetGame = new Chess();
        setGame(resetGame);
        setGameFen(resetGame.fen());
        setMoveHistory([]);
        setSelectedSquare(null);
        toast.info(t('Papan catur telah direset.'));
      } else if (data.action === 'CHESS_UNDO' && data.payload?.fen) {
        try {
          const undoGame = new Chess(data.payload.fen);
          setGame(undoGame);
          setGameFen(data.payload.fen);
          setMoveHistory(Array.isArray(data.payload.history) ? data.payload.history : undoGame.history());
          setSelectedSquare(null);
          toast.info(t('Langkah terakhir dibatalkan.'));
        } catch (err) {
          console.error('Failed to undo remote chess move', err);
        }
      } else if (data.action === 'CHESS_CLAIM_ROLE') {
        if (data.payload?.role === 'white') {
          setWhitePlayer(data.payload.player || null);
          if (data.payload.player?.name) {
            toast.info(t('{{player}} mengambil bidak Putih', { player: data.payload.player.name }));
          }
        } else if (data.payload?.role === 'black') {
          setBlackPlayer(data.payload.player || null);
          if (data.payload.player?.name) {
            toast.info(t('{{player}} mengambil bidak Hitam', { player: data.payload.player.name }));
          }
        }
      } else if (data.action === 'CHESS_MODE_CHANGE' && data.payload?.mode) {
        setGameMode(data.payload.mode);
      } else if (data.action === 'CHESS_TOGGLE_FREEPLAY' && data.payload?.isFreePlay !== undefined) {
        setIsFreePlay(Boolean(data.payload.isFreePlay));
      } else if (data.action === 'CHESS_QUERY_STATE') {
        if (game.history().length > 0) {
          socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
            channelId,
            action: 'CHESS_SYNC_STATE',
            payload: {
              fen: game.fen(),
              history: game.history(),
              turn: game.turn(),
              whitePlayer,
              blackPlayer,
            },
          });
        }
      }
    };

    socket.on('COMMUNITY_CALL_ACTIVITY_EVENT', handleRemoteActivityEvent);
    return () => {
      socket.off('COMMUNITY_CALL_ACTIVITY_EVENT', handleRemoteActivityEvent);
    };
  }, [socket, channelId, currentUserName, game, whitePlayer, blackPlayer]);
}
