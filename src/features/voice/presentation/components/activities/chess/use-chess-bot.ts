import { useCallback, useEffect } from 'react';
import { Chess, Square } from 'chess.js';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import { chooseBotMove } from '@/features/voice/presentation/components/activities/chess-ai';

interface UseChessBotOptions {
  game: Chess;
  gameMode: 'pvp' | 'vs-bot';
  botColor: 'w' | 'b';
  botDifficulty: 'easy' | 'medium' | 'hard';
  setGame: (game: Chess) => void;
  setGameFen: (fen: string) => void;
  setMoveHistory: (history: string[]) => void;
  setSelectedSquare: (square: Square | null) => void;
  setIsBotThinking: (thinking: boolean) => void;
}

export function useChessBot({
  game,
  gameMode,
  botColor,
  botDifficulty,
  setGame,
  setGameFen,
  setMoveHistory,
  setSelectedSquare,
  setIsBotThinking,
}: UseChessBotOptions) {
  const { t } = useTranslation();

  const makeBotMove = useCallback(() => {
    if (game.isGameOver() || game.turn() !== botColor) return;

    setIsBotThinking(true);
    const timer = setTimeout(() => {
      try {
        const selectedMove = chooseBotMove(game, botDifficulty);
        if (!selectedMove) {
          setIsBotThinking(false);
          return;
        }

        const gameCopy = new Chess(game.fen());
        const res = gameCopy.move(selectedMove);
        if (res) {
          setGame(gameCopy);
          setGameFen(gameCopy.fen());
          setMoveHistory(gameCopy.history());
          setSelectedSquare(null);

          if (gameCopy.isCheckmate()) {
            toast.error(t('Skakmat! Bot memenangkan permainan.'));
          } else if (gameCopy.isDraw()) {
            toast.info(t('Permainan berakhir remis.'));
          }
        }
      } catch (err) {
        console.error('Error during bot move calculation:', err);
      } finally {
        setIsBotThinking(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [game, botDifficulty, botColor]);

  useEffect(() => {
    if (gameMode === 'vs-bot' && game.turn() === botColor && !game.isGameOver()) {
      const cleanup = makeBotMove();
      return cleanup;
    }
  }, [game, gameMode, botColor, makeBotMove]);
}
