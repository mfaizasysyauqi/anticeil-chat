import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Socket } from 'socket.io-client';
import { Chess, Square } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import confetti from 'canvas-confetti';
import { ChessSidebarPanel, type PlayerSeat } from './chess-sidebar-panel';
import { toast } from 'sonner';
import { ColonyChannel } from '@/chat/chat-types';
import { useTranslation } from '@/core/i18n';
import { useChessBoardDimension } from './chess/use-chess-board-dimension';
import { useChessSocketSync } from './chess/use-chess-socket-sync';
import { useChessBot } from './chess/use-chess-bot';
import { useCapturedPieces } from './chess/use-captured-pieces';
import { useChessPlayerLabels } from './chess/use-chess-player-labels';
import { ChessTopPlayerBar, ChessBottomPlayerBar } from './chess/chess-player-bars';
import { ChessMobileControls } from './chess/chess-mobile-controls';

export interface ChessGameProps {
  channel: ColonyChannel;
  socket: Socket | null;
  currentUserName?: string;
  currentUser?: any;
  participants?: any[];
}

export function ChessGame({
  channel,
  socket,
  currentUserName,
  currentUser,
}: ChessGameProps) {
  const { t } = useTranslation();
  const [game, setGame] = useState(() => new Chess());
  const [gameFen, setGameFen] = useState(game.fen());
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [gameMode, setGameMode] = useState<'pvp' | 'vs-bot'>('vs-bot');
  const [botDifficulty, setBotDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);

  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);

  const [whitePlayer, setWhitePlayer] = useState<PlayerSeat | null>(null);
  const [blackPlayer, setBlackPlayer] = useState<PlayerSeat | null>(null);
  const [isFreePlay, setIsFreePlay] = useState(true);

  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);

  const myId = currentUser?.id || currentUserName || 'local-player';
  const myName = currentUserName || currentUser?.firstName || t('Pemain');

  const moveHistoryEndRef = useRef<HTMLDivElement>(null);
  const { boardWrapperRef, boardDimension } = useChessBoardDimension();

  useEffect(() => {
    moveHistoryEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [moveHistory]);

  useChessSocketSync({
    socket,
    channelId: channel.id,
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
  });

  const isCheckmate = game.isCheckmate();
  const isDraw = game.isDraw();
  const isCheck = game.isCheck();
  const isGameOver = game.isGameOver();
  const turn = game.turn() === 'w' ? 'Putih' : 'Hitam';

  const botColor = orientation === 'white' ? 'b' : 'w';
  const playerColor = orientation === 'white' ? 'w' : 'b';

  useChessBot({
    game,
    gameMode,
    botColor,
    botDifficulty,
    setGame,
    setGameFen,
    setMoveHistory,
    setSelectedSquare,
    setIsBotThinking,
  });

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
            channelId: channel.id,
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
    [game, gameMode, socket, channel.id, myName],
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
        channelId: channel.id,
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
        channelId: channel.id,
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
        channelId: channel.id,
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

  const capturedPieces = useCapturedPieces(game);

  const { topPlayerLabel, bottomPlayerLabel } = useChessPlayerLabels({
    orientation,
    gameMode,
    botDifficulty,
    whitePlayer,
    blackPlayer,
    myName,
  });

  return (
    <div className="h-full w-full flex flex-col xl:flex-row items-center justify-center p-2 sm:p-4 gap-2 sm:gap-4 lg:gap-6 bg-background text-foreground overflow-hidden select-none rounded-none border-0">
      <div className="flex flex-col items-center justify-center h-full max-h-full flex-1 min-h-0 min-w-0 max-w-full xl:max-w-[min(580px,calc(100vh-80px))] py-1">
        <ChessTopPlayerBar
          boardDimension={boardDimension}
          orientation={orientation}
          topPlayerLabel={topPlayerLabel}
          isBotThinking={isBotThinking}
          capturedPieces={capturedPieces}
        />

        <div ref={boardWrapperRef} className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
          <div
            style={{ width: boardDimension, height: boardDimension }}
            className="rounded-xl overflow-hidden shadow-2xl border-2 sm:border-4 border-border bg-card shrink-0 flex items-center justify-center transition-all"
          >
            <Chessboard
              options={{
                position: gameFen,
                onPieceDrop: onDrop,
                onSquareClick: handleSquareClick,
                onPieceClick: handlePieceClick,
                canDragPiece,
                squareStyles,
                boardOrientation: orientation,
                darkSquareStyle: { backgroundColor: 'var(--chess-board-dark)' },
                lightSquareStyle: { backgroundColor: 'var(--chess-board-light)' },
                boardStyle: {
                  borderRadius: '8px',
                  width: `${boardDimension}px`,
                  height: `${boardDimension}px`,
                  touchAction: 'none',
                },
              }}
            />
          </div>
        </div>

        <ChessBottomPlayerBar
          boardDimension={boardDimension}
          orientation={orientation}
          bottomPlayerLabel={bottomPlayerLabel}
          capturedPieces={capturedPieces}
        />

        <ChessMobileControls
          boardDimension={boardDimension}
          channelId={channel.id}
          socket={socket}
          gameMode={gameMode}
          setGameMode={setGameMode}
          botDifficulty={botDifficulty}
          setBotDifficulty={setBotDifficulty}
          isCheckmate={isCheckmate}
          isCheck={isCheck}
          turn={turn}
          moveHistory={moveHistory}
          isGameOver={isGameOver}
          isBotThinking={isBotThinking}
          onRotate={() => setOrientation((prev) => (prev === 'white' ? 'black' : 'white'))}
          undoMove={undoMove}
          resetGame={resetGame}
          isHistoryExpanded={isHistoryExpanded}
          setIsHistoryExpanded={setIsHistoryExpanded}
          moveHistoryEndRef={moveHistoryEndRef}
        />
      </div>

      <ChessSidebarPanel
        isCheckmate={isCheckmate}
        isDraw={isDraw}
        isCheck={isCheck}
        turn={turn}
        gameMode={gameMode}
        setGameMode={setGameMode}
        socket={socket}
        channelId={channel.id}
        isFreePlay={isFreePlay}
        setIsFreePlay={setIsFreePlay}
        whitePlayer={whitePlayer}
        blackPlayer={blackPlayer}
        myId={myId}
        claimSeat={claimSeat}
        botDifficulty={botDifficulty}
        setBotDifficulty={setBotDifficulty}
        moveHistory={moveHistory}
        moveHistoryEndRef={moveHistoryEndRef}
        resetGame={resetGame}
        setOrientation={setOrientation}
        undoMove={undoMove}
        isGameOver={isGameOver}
        isBotThinking={isBotThinking}
      />
    </div>
  );
}
