import { useCallback, useEffect, useRef, useState } from 'react';
import { Card, Game, Value, isWild } from 'uno-engine';

export const HUMAN_NAME = 'Kamu';
const BOT_NAMES = ['Bot Kiwi', 'Bot Mochi'];
const PLAYER_NAMES = [HUMAN_NAME, ...BOT_NAMES];

export const COLOR_HEX = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6'];
export const COLOR_NAMES = ['Merah', 'Kuning', 'Hijau', 'Biru'];

export interface ColorCardsPlayer {
  name: string;
  cards: number;
  isCurrent: boolean;
  isBot: boolean;
}

export interface ColorCardsState {
  players: ColorCardsPlayer[];
  topCard: Card | null;
  drawPile: number;
  discardCount: number;
  isOver: boolean;
  winner: string | null;
  isYourTurn: boolean;
  hand: Card[];
}

const VALUE_LABELS: Record<string, string> = {
  SKIP: '⊘',
  REVERSE: '⇄',
  DRAW_TWO: '+2',
  WILD: '★',
  WILD_DRAW_TWO: '+4',
};

function valueName(card: Card): string {
  return String((Value as unknown as Record<number, string>)[card.value] ?? card.value);
}

export function cardLabel(card: Card): string {
  const name = valueName(card);
  return VALUE_LABELS[name] ?? name;
}

export function cardHex(card: Card): string {
  if (isWild(card.value)) return '#334155';
  return COLOR_HEX[card.color] ?? '#64748b';
}

export function isPlayableAgainst(top: Card | null, card: Card): boolean {
  if (!top) return true;
  if (isWild(card.value)) return true;
  return card.color === top.color || card.value === top.value;
}

export function isPlayable(game: Game, card: Card): boolean {
  return isPlayableAgainst(game.discardedCard, card);
}

function snapshot(game: Game | null, discardCount: number): ColorCardsState {
  if (!game) {
    return {
      players: [],
      topCard: null,
      drawPile: 0,
      discardCount: 0,
      isOver: false,
      winner: null,
      isYourTurn: false,
      hand: [],
    };
  }

  const current = game.currentPlayer;
  const human = game.getPlayer(HUMAN_NAME);
  const finished = game.players.find((player) => player.hand.length === 0);

  return {
    players: game.players.map((player) => ({
      name: player.name,
      cards: player.hand.length,
      isCurrent: player.name === current?.name,
      isBot: player.name !== HUMAN_NAME,
    })),
    topCard: game.discardedCard ?? null,
    drawPile: game.deck?.length ?? 0,
    discardCount,
    isOver: Boolean(finished),
    winner: finished?.name ?? null,
    isYourTurn: current?.name === HUMAN_NAME,
    hand: human?.hand ?? [],
  };
}

export function useColorCards() {
  const gameRef = useRef<Game | null>(null);
  const [, setTick] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  const [pendingWild, setPendingWild] = useState<Card | null>(null);
  const [drawnThisTurn, setDrawnThisTurn] = useState(false);
  const [discardCount, setDiscardCount] = useState(1);
  const [lastPlayedBy, setLastPlayedBy] = useState<string | null>(null);

  const bump = useCallback(() => setTick((tick) => tick + 1), []);
  const pushLog = useCallback((line: string) => {
    setLog((previous) => [...previous.slice(-24), line]);
  }, []);

  const startGame = useCallback(() => {
    const game = new Game(PLAYER_NAMES);
    gameRef.current = game;
    setPendingWild(null);
    setLastPlayedBy(null);
    setDiscardCount(1);
    setLog(['Game baru dimulai - kamu jalan duluan atau tunggu bot.']);
    bump();
  }, [bump]);

  useEffect(() => {
    if (!gameRef.current) startGame();
  }, [startGame]);

  const game = gameRef.current;
  const state = snapshot(game, discardCount);
  const currentPlayerName = state.players.find((player) => player.isCurrent)?.name ?? '';

  useEffect(() => {
    setDrawnThisTurn(false);
  }, [currentPlayerName]);

  useEffect(() => {
    if (!game || state.isOver || !state.players.find((player) => player.isCurrent)?.isBot) {
      return;
    }

    const botName = game.currentPlayer.name;

    const timer = window.setTimeout(() => {
      const bot = game.getPlayer(botName);
      if (!bot) return;
      const playable = bot.hand.find((card) => isPlayable(game, card));

      try {
        if (playable) {
          if (isWild(playable.value)) {
            playable.color = Math.floor(Math.random() * 4);
          }
          game.play(playable);
          pushLog(`${botName} memainkan ${cardLabel(playable)}`);
          setLastPlayedBy(botName);
          setDiscardCount((count) => count + 1);
          if (bot.hand.length === 1) {
            try {
              game.uno(bot);
              pushLog(`${botName}: UNO!`);
            } catch {}
          }
        } else {
          game.draw();
          pushLog(`${botName} menarik kartu`);
          try {
            game.pass();
          } catch {}
        }
      } catch (error) {
        pushLog(`${botName} gagal bergerak`);
      }
      bump();
    }, 750);

    return () => window.clearTimeout(timer);
  }, [game, state.isOver, state.players, pushLog, bump]);

  const playCard = useCallback(
    (card: Card) => {
      if (!game || !state.isYourTurn || state.isOver) return;
      if (isWild(card.value)) {
        setPendingWild(card);
        return;
      }
      try {
        game.play(card);
        pushLog(`Kamu memainkan ${cardLabel(card)}`);
        setDrawnThisTurn(false);
        setLastPlayedBy(HUMAN_NAME);
        setDiscardCount((count) => count + 1);
        const human = game.getPlayer(HUMAN_NAME);
        if (human && human.hand.length === 1) {
          try {
            game.uno(human);
            pushLog('UNO!');
          } catch {}
        }
      } catch {
        pushLog('Kartu itu tidak bisa dimainkan sekarang');
      }
      bump();
    },
    [game, state.isYourTurn, state.isOver, pushLog, bump]
  );

  const chooseWildColor = useCallback(
    (colorIndex: number) => {
      if (!game || !pendingWild) return;
      pendingWild.color = colorIndex;
      try {
        game.play(pendingWild);
        pushLog(`Kamu memainkan ${cardLabel(pendingWild)} (${COLOR_NAMES[colorIndex]})`);
        setDrawnThisTurn(false);
        setLastPlayedBy(HUMAN_NAME);
        setDiscardCount((count) => count + 1);
        const human = game.getPlayer(HUMAN_NAME);
        if (human && human.hand.length === 1) {
          try {
            game.uno(human);
            pushLog('UNO!');
          } catch {}
        }
      } catch {
        pushLog('Kartu itu tidak bisa dimainkan sekarang');
      }
      setPendingWild(null);
      bump();
    },
    [game, pendingWild, pushLog, bump]
  );

  const cancelWild = useCallback(() => setPendingWild(null), []);

  const drawCard = useCallback(() => {
    if (!game || !state.isYourTurn || state.isOver) return;
    try {
      game.draw();
      setDrawnThisTurn(true);
      pushLog('Kamu menarik satu kartu');
    } catch {
      pushLog('Sudah menarik kartu di giliran ini');
    }
    bump();
  }, [game, state.isYourTurn, state.isOver, pushLog, bump]);

  const passTurn = useCallback(() => {
    if (!game || !state.isYourTurn || state.isOver) return;
    try {
      game.pass();
      setDrawnThisTurn(false);
      pushLog('Kamu melewati giliran');
    } catch {
      pushLog('Tarik kartu dulu sebelum melewati');
    }
    bump();
  }, [game, state.isYourTurn, state.isOver, pushLog, bump]);

  return {
    ...state,
    log,
    pendingWild,
    hasDrawn: drawnThisTurn,
    lastPlayedBy,
    startGame,
    playCard,
    drawCard,
    passTurn,
    chooseWildColor,
    cancelWild,
  };
}

export type ColorCardsController = ReturnType<typeof useColorCards>;
