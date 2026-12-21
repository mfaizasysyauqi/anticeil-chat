import { useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { ColonyChannel } from '@/core/types';
import { ColorCardsLocalTable } from '@/features/color-cards/presentation/components/color-cards-local-table';
import { ColorCardsOnlineTable } from '@/features/color-cards/presentation/components/color-cards-online-table';
import { useColorCardsOnline } from '@/features/color-cards/presentation/hooks/use-color-cards-online';

export function ColorCardsAntAppStage({
  channel,
  socket,
  currentUser,
}: {
  channel?: ColonyChannel | null;
  socket?: Socket | null;
  currentUser?: { id?: string; name?: string } | null;
}) {
  const online = useColorCardsOnline({ channel, socket, currentUser });
  const [preferBot, setPreferBot] = useState(true);

  if (online.isOnline && !preferBot) {
    return <ColorCardsOnlineTable online={online} onPlayBot={() => setPreferBot(true)} />;
  }

  return (
    <ColorCardsLocalTable onPlayOnline={online.isOnline ? () => setPreferBot(false) : undefined} />
  );
}
