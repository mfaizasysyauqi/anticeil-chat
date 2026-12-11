import { Socket } from 'socket.io-client';
import { Chessboard } from 'react-chessboard';
import { ChessSidebarPanel } from '@/features/voice/presentation/components/activities/chess-sidebar-panel';
import { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { useChessSocketSync } from '@/features/voice/presentation/components/activities/chess/use-chess-socket-sync';
import { useChessBot } from '@/features/voice/presentation/components/activities/chess/use-chess-bot';
import { useCapturedPieces } from '@/features/voice/presentation/components/activities/chess/use-captured-pieces';
import { useChessPlayerLabels } from '@/features/voice/presentation/components/activities/chess/use-chess-player-labels';
import { ChessTopPlayerBar, ChessBottomPlayerBar } from '@/features/voice/presentation/components/activities/chess/chess-player-bars';
import { ChessMobileControls } from '@/features/voice/presentation/components/activities/chess/chess-mobile-controls';
import { useChessGameState } from '@/features/voice/presentation/components/activities/chess/use-chess-game-state';
import { useChessGameMoves } from '@/features/voice/presentation/components/activities/chess/use-chess-game-moves';
import { useChessGameControls } from '@/features/voice/presentation/components/activities/chess/use-chess-game-controls';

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
  const {
    game,
    setGame,
    gameFen,
    setGameFen,
    orientation,
    setOrientation,
    gameMode,
    setGameMode,
    botDifficulty,
    setBotDifficulty,
    isBotThinking,
    setIsBotThinking,
    moveHistory,
    setMoveHistory,
    selectedSquare,
    setSelectedSquare,
    whitePlayer,
    setWhitePlayer,
    blackPlayer,
    setBlackPlayer,
    isFreePlay,
    setIsFreePlay,
    isHistoryExpanded,
    setIsHistoryExpanded,
    myId,
    myName,
    moveHistoryEndRef,
    boardWrapperRef,
    boardDimension,
  } = useChessGameState({ currentUserName, currentUser });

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

  const {
    onDrop,
    handleSquareClick,
    handlePieceClick,
    canDragPiece,
  } = useChessGameMoves({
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
    channelId: channel.id,
  });

  const {
    squareStyles,
    resetGame,
    undoMove,
    claimSeat,
  } = useChessGameControls({
    game,
    gameMode,
    socket,
    channelId: channel.id,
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
  });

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
