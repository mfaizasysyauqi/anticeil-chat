import { useState, useEffect, useRef } from 'react';
import { Chess, Square } from 'chess.js';
import { useTranslation } from '@/core/i18n/index';
import type { PlayerSeat } from '@/features/voice/presentation/components/activities/chess-sidebar-panel';
import { useChessBoardDimension } from '@/features/voice/presentation/components/activities/chess/use-chess-board-dimension';

export interface UseChessGameStateParams {
  currentUserName?: string;
  currentUser?: any;
}

export function useChessGameState({
  currentUserName,
  currentUser,
}: UseChessGameStateParams) {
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

  return {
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
  };
}
