import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { ColonyChannel } from '@/core/types';
import type { CardFace } from '@/features/color-cards/presentation/components/color-card';

export interface OnlinePlayer {
  id: string;
  cards: number;
  uno: boolean;
}

export interface OnlineSnapshot {
  current?: string;
  direction?: number;
  top_card?: CardFace;
  deck_count?: number;
  discard_count?: number;
  drawn?: boolean;
  winner?: string | null;
  players?: OnlinePlayer[];
  hand?: CardFace[];
  joined?: string[];
  last_actor?: string;
  error?: string;
}

const EVENT = 'COMMUNITY_CALL_ACTIVITY_EVENT';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function useColorCardsOnline({
  channel,
  socket,
  currentUser,
}: {
  channel?: ColonyChannel | null;
  socket?: Socket | null;
  currentUser?: { id?: string } | null;
}) {
  const [snapshot, setSnapshot] = useState<OnlineSnapshot | null>(null);
  const [lastEvent, setLastEvent] = useState('');
  const channelId = channel?.id;
  const senderIdRef = useRef(currentUser?.id || '');

  const send = useCallback(
    (action: string, payload: Record<string, unknown> = {}) =>
      new Promise<OnlineSnapshot | null>((resolve) => {
        if (!socket || !channelId) {
          resolve(null);
          return;
        }
        socket.emit(EVENT, { channelId, action, payload }, (ack: unknown) => {
          const cards = isRecord(ack) && isRecord(ack.colorCards) ? (ack.colorCards as OnlineSnapshot) : null;
          if (cards) {
            setSnapshot((previous) => ({ ...previous, ...cards }));
            if (cards.error) setLastEvent(String(cards.error));
          }
          resolve(cards);
        });
      }),
    [socket, channelId]
  );

  useEffect(() => {
    if (!socket || !channelId) return;

    const handleActivity = (data: unknown) => {
      if (!isRecord(data) || data.channelId !== channelId) return;
      if (data.action !== 'COLOR_CARDS_STATE') return;
      const payload = isRecord(data.payload) ? data.payload : {};
      setSnapshot((previous) => ({ ...previous, ...(payload as OnlineSnapshot) }));
      void send('COLOR_CARDS_QUERY_STATE');
    };

    socket.on(EVENT, handleActivity);
    void send('COLOR_CARDS_JOIN');

    return () => {
      socket.off(EVENT, handleActivity);
    };
  }, [socket, channelId, send]);

  return {
    isOnline: Boolean(socket && channelId),
    snapshot,
    lastEvent,
    send,
    myId: senderIdRef.current,
  };
}
