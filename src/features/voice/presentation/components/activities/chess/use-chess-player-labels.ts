import { useMemo } from 'react';
import { useTranslation } from '@/core/i18n/index';
import type { PlayerSeat } from '@/features/voice/presentation/components/activities/chess-sidebar-panel';

interface UseChessPlayerLabelsOptions {
  orientation: 'white' | 'black';
  gameMode: 'pvp' | 'vs-bot';
  botDifficulty: 'easy' | 'medium' | 'hard';
  whitePlayer: PlayerSeat | null;
  blackPlayer: PlayerSeat | null;
  myName: string;
}

export function useChessPlayerLabels({
  orientation,
  gameMode,
  botDifficulty,
  whitePlayer,
  blackPlayer,
  myName,
}: UseChessPlayerLabelsOptions) {
  const { t } = useTranslation();

  const topPlayerLabel = useMemo(() => {
    if (orientation === 'white') {
      if (gameMode === 'vs-bot') return `Bot AI (${botDifficulty.toUpperCase()})`;
      return blackPlayer?.name
        ? `${blackPlayer.name} (${t('Hitam')})`
        : t('Hitam (Menunggu)');
    } else {
      if (gameMode === 'vs-bot') return `Bot AI (${botDifficulty.toUpperCase()})`;
      return whitePlayer?.name
        ? `${whitePlayer.name} (${t('Putih')})`
        : t('Putih (Menunggu)');
    }
  }, [orientation, gameMode, botDifficulty, blackPlayer, whitePlayer, t]);

  const bottomPlayerLabel = useMemo(() => {
    if (orientation === 'white') {
      return whitePlayer?.name ? `${whitePlayer.name} (${t('Putih')})` : `${myName} (${t('Putih')})`;
    } else {
      return blackPlayer?.name ? `${blackPlayer.name} (${t('Hitam')})` : `${myName} (${t('Hitam')})`;
    }
  }, [orientation, whitePlayer, blackPlayer, myName, t]);

  return { topPlayerLabel, bottomPlayerLabel };
}
