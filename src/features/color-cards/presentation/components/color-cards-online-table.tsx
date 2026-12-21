import { useMemo, useState } from 'react';
import { Bot, Repeat, RotateCcw, Trophy } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils';
import {
  ColorCard,
  ColorCardBack,
  cardFaceHex,
} from '@/features/color-cards/presentation/components/color-card';
import { useColorCardsOnline } from '@/features/color-cards/presentation/hooks/use-color-cards-online';

const CHOOSABLE_COLORS = ['red', 'yellow', 'green', 'blue'];

function isPlayableAgainstTop(top: CardFaceLike | undefined, card: CardFaceLike): boolean {
  if (!top) return true;
  if (card.color === 'wild') return true;
  return card.color === top.color || card.value === top.value;
}

type CardFaceLike = { color?: string; value: number | string };

function playerLabel(id: string, myId: string, index: number, t: (key: string) => string): string {
  if (id === myId) return t('Kamu');
  return `${t('Pemain')} ${index + 1}`;
}

function OnlineSeat({
  id,
  label,
  cards,
  isCurrent,
  uno,
}: {
  id: string;
  label: string;
  cards: number;
  isCurrent: boolean;
  uno: boolean;
}) {
  return (
    <div
      className={cn(
        'flex min-w-0 items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 transition-colors',
        isCurrent ? 'border-primary/50 bg-primary/5' : 'border-border/60 bg-card',
      )}
      data-player={id}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          className={cn(
            'size-1.5 shrink-0 rounded-full',
            isCurrent ? 'animate-pulse bg-primary' : 'bg-muted-foreground/30',
          )}
        />
        <span
          className={cn(
            'truncate text-2xs font-medium',
            isCurrent ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          {label}
        </span>
        {uno && (
          <Badge variant="secondary" className="px-1 py-0 text-3xs">
            UNO
          </Badge>
        )}
      </div>
      <span className="flex shrink-0 items-center gap-1 text-2xs tabular-nums text-muted-foreground">
        <ColorCardBack className="h-4 w-3" />
        {cards}
      </span>
    </div>
  );
}

export function ColorCardsOnlineTable({
  online,
  onPlayBot,
}: {
  online: ReturnType<typeof useColorCardsOnline>;
  onPlayBot: () => void;
}) {
  const { t } = useTranslation();
  const { snapshot, send, myId, lastEvent } = online;
  const [wildIndex, setWildIndex] = useState<number | null>(null);

  const started = Boolean(snapshot?.top_card);
  const hand = snapshot?.hand ?? [];
  const top = snapshot?.top_card;
  const isYourTurn = snapshot?.current === myId;
  const joined = snapshot?.joined ?? [];
  const players = snapshot?.players ?? [];

  const labels = useMemo(() => {
    const map = new Map<string, string>();
    players.forEach((player, index) => map.set(player.id, playerLabel(player.id, myId, index, t)));
    joined.forEach((id, index) => {
      if (!map.has(id)) map.set(id, playerLabel(id, myId, index, t));
    });
    return map;
  }, [players, joined, myId, t]);

  const seats = started
    ? players.map((player, index) => ({
        id: player.id,
        label: labels.get(player.id) ?? playerLabel(player.id, myId, index, t),
        cards: player.cards,
        isCurrent: snapshot?.current === player.id,
        uno: player.uno,
      }))
    : joined.map((id, index) => ({
        id,
        label: labels.get(id) ?? playerLabel(id, myId, index, t),
        cards: 0,
        isCurrent: false,
        uno: false,
      }));

  const controlsCluster = (
    <div className="flex items-center gap-0.5 rounded-full border border-border/60 bg-background/90 p-0.5 shadow-sm">
      <Button
        size="icon-sm"
        variant="ghost"
        onClick={onPlayBot}
        title={t('Mode bot')}
        aria-label={t('Mode bot')}
      >
        <Bot />
      </Button>
      {started ? (
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={() => void send('COLOR_CARDS_START')}
          title={t('Game baru')}
          aria-label={t('Game baru')}
        >
          <RotateCcw />
        </Button>
      ) : (
        <Button
          size="xs"
          className="rounded-full px-2.5"
          disabled={joined.length < 2}
          onClick={() => void send('COLOR_CARDS_START')}
        >
          {t('Mulai')}
        </Button>
      )}
    </div>
  );

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,var(--color-primary)_0%,transparent_58%)] opacity-[0.07]" />
        <div className="absolute left-1/2 top-1/2 size-[min(80vh,660px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-border/50" />
        <div className="absolute left-1/2 top-1/2 size-[min(58vh,470px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-border/30" />
      </div>

      <div className="relative mx-auto grid w-full max-w-3xl grid-cols-1 gap-1.5 px-4 pt-3 sm:grid-cols-3">
        {seats.map((seat) => (
          <OnlineSeat
            key={seat.id}
            id={seat.id}
            label={seat.label}
            cards={seat.cards}
            isCurrent={seat.isCurrent}
            uno={seat.uno}
          />
        ))}
        {seats.length === 0 && (
          <p className="col-span-full py-1.5 text-center text-2xs text-muted-foreground">
            {t('Tunggu teman bergabung di voice channel ini...')}
          </p>
        )}
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center gap-8 px-4">
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => void send('COLOR_CARDS_DRAW')}
            disabled={!isYourTurn || Boolean(snapshot?.winner) || Boolean(snapshot?.drawn)}
            className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            aria-label={t('Tarik kartu')}
          >
            <span className="relative block h-24 w-16">
              <ColorCardBack className="absolute left-2 top-2 h-full w-full opacity-40" />
              <ColorCardBack className="absolute left-1 top-1 h-full w-full opacity-70" />
              <ColorCardBack className="relative h-full w-full" />
            </span>
          </button>
          <span className="text-2xs tabular-nums text-muted-foreground">
            {snapshot?.deck_count ?? 0} {t('sisa')}
          </span>
        </div>

        <span className="text-muted-foreground/40" aria-hidden>
          <Repeat className="size-5" />
        </span>

        <div className="flex flex-col items-center gap-2">
          <div className="relative">
            <div className="absolute left-1.5 top-1.5 h-24 w-16 rounded-lg border border-black/30 bg-zinc-950/60" />
            <div className="absolute left-[3px] top-[3px] h-24 w-16 rounded-lg border border-black/40 bg-zinc-900/80" />
            {top ? (
              <ColorCard card={top} large />
            ) : (
              <div className="flex h-24 w-16 items-center justify-center rounded-lg border border-dashed border-border/70 text-2xs text-muted-foreground">
                -
              </div>
            )}
          </div>
          <span className="text-2xs text-muted-foreground">{t('kartu teratas')}</span>
        </div>
      </div>

      <div className="relative space-y-2 px-4 pb-3 pt-1">
        <div className="mx-auto w-full max-w-3xl space-y-2">
          {wildIndex !== null && (
            <div className="space-y-1.5 rounded-xl border border-border/60 bg-card p-3">
              <p className="text-2xs font-medium text-muted-foreground">
                {t('Pilih warna untuk kartu wild:')}
              </p>
              <div className="flex gap-1.5">
                {CHOOSABLE_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => {
                      void send('COLOR_CARDS_PLAY', { index: wildIndex, color });
                      setWildIndex(null);
                    }}
                    className="h-8 w-8 cursor-pointer rounded-full border-2 border-white/70 transition-transform hover:scale-110"
                    style={{ backgroundColor: cardFaceHex({ color, value: 0 }) }}
                    aria-label={t(color)}
                  />
                ))}
                <Button size="xs" variant="ghost" onClick={() => setWildIndex(null)}>
                  {t('Batal')}
                </Button>
              </div>
            </div>
          )}

          {started && (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-2xs font-medium text-muted-foreground">
                  {t('Kartumu')} ({hand.length})
                </p>
                <div className="flex items-center gap-1.5">
                  {isYourTurn &&
                    !snapshot?.winner &&
                    (snapshot?.drawn ? (
                      <Button size="xs" variant="outline" onClick={() => void send('COLOR_CARDS_PASS')}>
                        {t('Lewati')}
                      </Button>
                    ) : (
                      <Button size="xs" onClick={() => void send('COLOR_CARDS_DRAW')}>
                        {t('Ambil Kartu')}
                      </Button>
                    ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {hand.length === 0 && (
                  <p className="py-3 text-2xs text-muted-foreground">
                    {t('Tidak ada kartu di tangan.')}
                  </p>
                )}
                {hand.map((card, index) => {
                  const playable = isPlayableAgainstTop(top, card);
                  return (
                    <ColorCard
                      key={`${card.color}-${card.value}-${index}`}
                      card={card}
                      playable={playable}
                      onClick={
                        isYourTurn && playable
                          ? () => {
                              if (card.color === 'wild') {
                                setWildIndex(index);
                                return;
                              }
                              void send('COLOR_CARDS_PLAY', { index });
                            }
                          : undefined
                      }
                    />
                  );
                })}
              </div>
            </>
          )}

          <div className="flex items-center justify-between gap-2">
            <p className="min-h-4 min-w-0 truncate text-2xs text-muted-foreground">
              {started ? lastEvent : t('Tekan Mulai untuk memulai permainan.')}
            </p>
            {controlsCluster}
          </div>
        </div>
      </div>

      {snapshot?.winner && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-background/70 backdrop-blur-xs">
          <Trophy className="size-7 text-warning-solid" />
          <p className="text-sm font-semibold">
            {snapshot.winner === myId
              ? t('Kamu menang!')
              : t('{{name}} menang', { name: labels.get(snapshot.winner) ?? snapshot.winner })}
          </p>
          <Button size="sm" onClick={() => void send('COLOR_CARDS_START')}>
            {t('Main lagi')}
          </Button>
        </div>
      )}
    </div>
  );
}
