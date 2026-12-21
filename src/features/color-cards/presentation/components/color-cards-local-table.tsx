import { Repeat, RotateCcw, Trophy, Users } from 'lucide-react';
import { Card, Value, isWild } from 'uno-engine';
import { useTranslation } from '@/core/i18n';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils';
import {
  ColorCard,
  ColorCardBack,
  type CardFace,
} from '@/features/color-cards/presentation/components/color-card';
import {
  COLOR_HEX,
  COLOR_NAMES,
  isPlayableAgainst,
  useColorCards,
  type ColorCardsPlayer,
} from '@/features/color-cards/presentation/hooks/use-color-cards';

const COLOR_NAME_BY_INDEX = ['red', 'yellow', 'green', 'blue'];

export function toCardFace(card: Card): CardFace {
  const valueName = String((Value as unknown as Record<number, string>)[card.value] ?? card.value);
  const value = /^\d+$/.test(valueName)
    ? Number(valueName)
    : valueName === 'DRAW_TWO'
      ? 'draw_two'
      : valueName === 'WILD_DRAW_TWO'
        ? 'wild_draw_four'
        : valueName.toLowerCase();

  return { color: isWild(card.value) ? 'wild' : COLOR_NAME_BY_INDEX[card.color], value };
}

function PlayerSeat({ player }: { player: ColorCardsPlayer }) {
  const { t } = useTranslation();
  const label = player.name === 'Kamu' ? t('Kamu') : player.name;

  return (
    <div
      className={cn(
        'flex min-w-0 items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 transition-colors',
        player.isCurrent ? 'border-primary/50 bg-primary/5' : 'border-border/60 bg-card',
      )}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          className={cn(
            'size-1.5 shrink-0 rounded-full',
            player.isCurrent ? 'animate-pulse bg-primary' : 'bg-muted-foreground/30',
          )}
        />
        <span
          className={cn(
            'truncate text-2xs font-medium',
            player.isCurrent ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          {label}
        </span>
      </div>
      <span className="flex shrink-0 items-center gap-1 text-2xs tabular-nums text-muted-foreground">
        <ColorCardBack className="h-4 w-3" />
        {player.cards}
      </span>
    </div>
  );
}

export function ColorCardsLocalTable({ onPlayOnline }: { onPlayOnline?: () => void }) {
  const { t } = useTranslation();
  const controller = useColorCards();

  const controlsCluster = (
    <div className="flex items-center gap-0.5 rounded-full border border-border/60 bg-background/90 p-0.5 shadow-sm">
      {onPlayOnline && (
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={onPlayOnline}
          title={t('Mode online')}
          aria-label={t('Mode online')}
        >
          <Users />
        </Button>
      )}
      <Button
        size="icon-sm"
        variant="ghost"
        onClick={controller.startGame}
        title={t('Game baru')}
        aria-label={t('Game baru')}
      >
        <RotateCcw />
      </Button>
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
        {controller.players.map((player) => (
          <PlayerSeat key={player.name} player={player} />
        ))}
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center gap-8 px-4">
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={controller.drawCard}
            disabled={!controller.isYourTurn || controller.isOver || controller.hasDrawn}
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
            {controller.drawPile} {t('sisa')}
          </span>
        </div>

        <span className="text-muted-foreground/40" aria-hidden>
          <Repeat className="size-5" />
        </span>

        <div className="flex flex-col items-center gap-2">
          <div className="relative">
            <div className="absolute left-1.5 top-1.5 h-24 w-16 rounded-lg border border-black/30 bg-zinc-950/60" />
            <div className="absolute left-[3px] top-[3px] h-24 w-16 rounded-lg border border-black/40 bg-zinc-900/80" />
            {controller.topCard ? (
              <ColorCard card={toCardFace(controller.topCard)} large />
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
          {controller.pendingWild && (
            <div className="space-y-1.5 rounded-xl border border-border/60 bg-card p-3">
              <p className="text-2xs font-medium text-muted-foreground">
                {t('Pilih warna untuk kartu wild:')}
              </p>
              <div className="flex gap-1.5">
                {COLOR_HEX.map((hex, index) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => controller.chooseWildColor(index)}
                    className="h-8 w-8 cursor-pointer rounded-full border-2 border-white/70 transition-transform hover:scale-110"
                    style={{ backgroundColor: hex }}
                    aria-label={t(COLOR_NAMES[index])}
                  />
                ))}
                <Button size="xs" variant="ghost" onClick={controller.cancelWild}>
                  {t('Batal')}
                </Button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <p className="text-2xs font-medium text-muted-foreground">
              {t('Kartumu')} ({controller.hand.length})
            </p>
            <div className="flex items-center gap-1.5">
              {controller.isYourTurn &&
                !controller.isOver &&
                (controller.hasDrawn ? (
                  <Button size="xs" variant="outline" onClick={controller.passTurn}>
                    {t('Lewati')}
                  </Button>
                ) : (
                  <Button size="xs" onClick={controller.drawCard}>
                    {t('Ambil Kartu')}
                  </Button>
                ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {controller.hand.length === 0 && (
              <p className="py-3 text-2xs text-muted-foreground">{t('Tidak ada kartu di tangan.')}</p>
            )}
            {controller.hand.map((card, index) => {
              const playable = isPlayableAgainst(controller.topCard, card);
              return (
                <ColorCard
                  key={`${card.value}-${card.color}-${index}`}
                  card={toCardFace(card)}
                  playable={playable}
                  onClick={
                    controller.isYourTurn && playable ? () => controller.playCard(card) : undefined
                  }
                />
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 truncate text-2xs text-muted-foreground">
              {controller.log[controller.log.length - 1]}
            </p>
            {controlsCluster}
          </div>
        </div>
      </div>

      {controller.isOver && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-background/70 backdrop-blur-xs">
          <Trophy className="size-7 text-warning-solid" />
          <p className="text-sm font-semibold">
            {controller.winner === 'Kamu'
              ? t('Kamu menang!')
              : t('{{name}} menang', { name: controller.winner ?? '-' })}
          </p>
          <Button size="sm" onClick={controller.startGame}>
            {t('Main lagi')}
          </Button>
        </div>
      )}
    </div>
  );
}
