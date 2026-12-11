import { useCallback } from 'react';
import { Socket } from 'socket.io-client';
import { Chess, Square } from 'chess.js';
import confetti from 'canvas-confetti';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import type { PlayerSeat } from '@/features/voice/presentation/components/activities/chess-sidebar-panel';

export interface UseChessGameMovesParams {
  game: Chess;
  gameMode: 'pvp' | 'vs-bot';
  botColor: 'w' | 'b';
  playerColor: 'w' | 'b';
  isFreePlay: boolean;
  isBotThinking: boolean;
  whitePlayer: PlayerSeat | null;
  blackPlayer: PlayerSeat | null;
  myId: string;
  myName: string;
  selectedSquare: Square | null;
  setSelectedSquare: (square: Square | null) => void;
  setGame: (game: Chess) => void;
  setGameFen: (fen: string) => void;
  setMoveHistory: (history: string[]) => void;
  socket: Socket | null;
  channelId: string;
}

export function useChessGameMoves({
  game,
  gameMode,
  botColor,
  playerColor,
  isFreePlay,
  isBotThinking,
  whitePlayer,
  blackPlayer,
  myId,
  myName,
  selectedSquare,
  setSelectedSquare,
  setGame,
  setGameFen,
  setMoveHistory,
  socket,
  channelId,
}: UseChessGameMovesParams) {
  const { t } = useTranslation();

  const makeAMove = useCallback(
    (move: { from: Square; to: Square; promotion?: string }) => {
      try {
        const gameCopy = new Chess(game.fen());
        const result = gameCopy.move(move);

        if (!result) return false;

        setGame(gameCopy);
        setGameFen(gameCopy.fen());
        const newHistory = gameCopy.history();
        setMoveHistory(newHistory);
        setSelectedSquare(null);

        if (gameCopy.isCheckmate()) {
          confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
          toast.success(t('🎉 Skakmat! Anda menang!'));
        }

        if (gameMode === 'pvp') {
          socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
            channelId,
            action: 'CHESS_MOVE',
            payload: {
              fen: gameCopy.fen(),
              move,
              history: newHistory,
              playerName: myName,
              turn: gameCopy.turn(),
            },
          });
        }

        return true;
      } catch {
        return false;
      }
    },
    [game, gameMode, socket, channelId, myName],
  );

  const onSelectOrMoveSquare = useCallback(
    (square: Square) => {
      if (isBotThinking || game.isGameOver()) return;

      if (gameMode === 'vs-bot' && game.turn() === botColor) return;

      if (gameMode === 'pvp' && !isFreePlay) {
        if (game.turn() === 'w' && whitePlayer && whitePlayer.id !== myId) return;
        if (game.turn() === 'b' && blackPlayer && blackPlayer.id !== myId) return;
      }

      const pieceOnSquare = game.get(square);

      if (!selectedSquare) {
        if (pieceOnSquare && pieceOnSquare.color === game.turn()) {
          if (gameMode === 'vs-bot' && pieceOnSquare.color !== playerColor) return;
          setSelectedSquare(square);
        }
        return;
      }

      if (selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }

      if (pieceOnSquare && pieceOnSquare.color === game.turn()) {
        setSelectedSquare(square);
        return;
      }

      const validMoves = game.moves({ square: selectedSquare, verbose: true });
      const isValid = validMoves.some((m) => m.to === square);

      if (isValid) {
        makeAMove({
          from: selectedSquare,
          to: square,
          promotion: 'q',
        });
      }

      setSelectedSquare(null);
    },
    [
      isBotThinking,
      game,
      gameMode,
      botColor,
      playerColor,
      isFreePlay,
      whitePlayer,
      blackPlayer,
      myId,
      selectedSquare,
      makeAMove,
    ],
  );

  const handleSquareClick = useCallback(
    (args: any) => {
      const sq = (typeof args === 'string' ? args : args?.square) as Square;
      if (sq) onSelectOrMoveSquare(sq);
    },
    [onSelectOrMoveSquare],
  );

  const handlePieceClick = useCallback(
    (args: any) => {
      const sq = (typeof args === 'string' ? args : args?.square) as Square;
      if (sq) onSelectOrMoveSquare(sq);
    },
    [onSelectOrMoveSquare],
  );

  const canDragPiece = useCallback(
    (args: any) => {
      if (isBotThinking || game.isGameOver()) return false;

      let pieceCode = '';
      if (typeof args === 'string') {
        pieceCode = args;
      } else if (args?.piece) {
        pieceCode = typeof args.piece === 'string' ? args.piece : args.piece.pieceType || '';
      } else if (args?.pieceType) {
        pieceCode = args.pieceType;
      }

      const pieceColor = pieceCode[0]?.toLowerCase() === 'w' ? 'w' : 'b';

      if (pieceColor !== game.turn()) return false;

      if (gameMode === 'vs-bot' && pieceColor !== playerColor) return false;

      if (gameMode === 'pvp' && !isFreePlay) {
        if (pieceColor === 'w' && whitePlayer && whitePlayer.id !== myId) return false;
        if (pieceColor === 'b' && blackPlayer && blackPlayer.id !== myId) return false;
      }

      return true;
    },
    [game, isBotThinking, gameMode, playerColor, isFreePlay, whitePlayer, blackPlayer, myId],
  );

  const onDrop = (arg1: any, arg2?: any) => {
    if (isBotThinking) return false;

    const sourceSquare = (typeof arg1 === 'string' ? arg1 : arg1?.sourceSquare) as Square;
    const targetSquare = (typeof arg2 === 'string' ? arg2 : arg1?.targetSquare) as Square;

    if (!sourceSquare || !targetSquare) return false;
    if (gameMode === 'vs-bot' && game.turn() === botColor) return false;

    const success = makeAMove({
      from: sourceSquare,
      to: targetSquare,
      promotion: 'q',
    });

    if (success) {
      setSelectedSquare(null);
      return true;
    }
    return false;
  };

  return {
    makeAMove,
    onSelectOrMoveSquare,
    handleSquareClick,
    handlePieceClick,
    canDragPiece,
    onDrop,
  };
}
