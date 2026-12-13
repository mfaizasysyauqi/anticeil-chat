import { Bell, Bird, Bug, Hammer, Hand, Megaphone, PartyPopper, Sparkles, Volume2 } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';
import { Popover, PopoverTrigger, PopoverContent } from '@/shared/ui/popover';
import { cn } from '@/shared/utils/index';
import { api } from '@/core/network/api';
import { toast } from 'sonner';
import { playPreviewSound } from '@/shared/utils/sound-preview';
import { useTranslation } from '@/core/i18n/index';
import type { Colony, ColonySound } from '@/core/types';

const SOUND_ICONS: Record<string, typeof Megaphone> = {
  airhorn: Megaphone,
  quack: Bird,
  tada: PartyPopper,
  bonk: Hammer,
  applause: Hand,
  cricket: Bug,
  chime: Bell,
};

const SOUNDBOARD_EFFECTS = [
  { id: 'airhorn', name: 'Airhorn', emoji: '📢', desc: 'Hype horn' },
  { id: 'quack', name: 'Bebek Quack', emoji: '🦆', desc: 'Konyol' },
  { id: 'tada', name: 'Ta-da!', emoji: '🎉', desc: 'Perayaan' },
  { id: 'bonk', name: 'Bonk', emoji: '🔨', desc: 'Pukulan kartun' },
  { id: 'applause', name: 'Tepuk Tangan', emoji: '👏', desc: 'Sorak tepuk' },
  { id: 'cricket', name: 'Jangkrik', emoji: '🦗', desc: 'Hening' },
  { id: 'chime', name: 'Chime Ding', emoji: '🔔', desc: 'Notifikasi' },
];

export interface CallSoundboardPopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channelId?: string;
  activeColony?: Colony | null;
  colonySounds: ColonySound[];
  activeSoundPlaying: string | null;
  setActiveSoundPlaying: (soundId: string | null) => void;
}

export function CallSoundboardPopover({
  open,
  onOpenChange,
  channelId,
  activeColony,
  colonySounds,
  activeSoundPlaying,
  setActiveSoundPlaying,
}: CallSoundboardPopoverProps) {
  const { t } = useTranslation();

  const playColonySound = (cs: ColonySound) => {
    setActiveSoundPlaying(cs.id);
    void playPreviewSound(cs.soundType || cs.id, {
      isSoundboard: true,
      url: cs.url || null,
      volumeOverride: typeof cs.volume === 'number' ? cs.volume : 1,
    });
    if (channelId && !channelId.startsWith('standalone-')) {
      api
        .post(`/v1/channels/${encodeURIComponent(channelId)}/soundboard`, {
          soundId: cs.id,
          soundType: cs.soundType || 'audio',
          name: cs.name,
          emoji: cs.emoji || '🔊',
          url: cs.url || null,
          volume: cs.volume ?? 1,
          hubId: activeColony?.id,
        })
        .catch(() => {});
    }
    toast.success(t('Memainkan efek {{name}}!', { name: cs.name }), { duration: 1500 });
    setTimeout(() => setActiveSoundPlaying(null), 700);
  };

  const playEffect = (snd: (typeof SOUNDBOARD_EFFECTS)[number]) => {
    setActiveSoundPlaying(snd.id);
    void playPreviewSound(snd.id, { isSoundboard: true });
    if (channelId && !channelId.startsWith('standalone-')) {
      api
        .post(`/v1/channels/${encodeURIComponent(channelId)}/soundboard`, {
          soundId: snd.id,
          soundType: snd.id,
          name: snd.name,
          emoji: snd.emoji,
          hubId: activeColony?.id,
        })
        .catch(() => {});
    }
    toast.success(t('Memainkan efek {{name}}!', { name: t(snd.name) }), { duration: 1500 });
    setTimeout(() => setActiveSoundPlaying(null), 700);
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={cn(
                  "h-9 w-10 items-center justify-center rounded-lg text-foreground hover:bg-muted/60 transition-colors cursor-pointer hidden md:flex",
                  open && "bg-muted text-primary"
                )}
                aria-label={t('Soundboard')}
              >
                <Sparkles className="size-5" />
              </button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs font-semibold">
            {t('Soundboard & Efek Suara')}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <PopoverContent
        side="top"
        align="center"
        sideOffset={14}
        className="w-80 p-3 bg-card border border-border shadow-2xl rounded-2xl text-foreground z-50 animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="space-y-2.5">
          <div className="flex items-center justify-between pb-1.5 border-b border-border/50">
            <div className="flex items-center gap-1.5">
              <Sparkles className="size-4 text-primary" />
              <span className="text-xs font-bold text-foreground">{t('Soundboard Suara')}</span>
            </div>
            <span className="text-xss text-muted-foreground uppercase tracking-wider font-semibold">
              {t('{{count}} Efek', { count: SOUNDBOARD_EFFECTS.length + colonySounds.length })}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto custom-scrollbar pr-0.5">
            {colonySounds.map((cs) => {
              const isPlaying = activeSoundPlaying === cs.id;
              return (
                <button
                  key={cs.id}
                  type="button"
                  onClick={() => playColonySound(cs)}
                  className={cn(
                    "flex items-center gap-2 p-2 rounded-xl text-left border transition-all cursor-pointer group",
                    isPlaying
                      ? "bg-primary/20 border-primary shadow-xs ring-1 ring-primary"
                      : "bg-muted/40 hover:bg-muted/80 border-border/60 hover:border-primary/40"
                  )}
                >
                  <span className="shrink-0 group-hover:scale-110 transition-transform">
                    {cs.emoji || <Volume2 className="size-4" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground truncate">{cs.name}</p>
                    <p className="text-xss text-muted-foreground truncate">{t('Colony')}</p>
                  </div>
                </button>
              );
            })}
            {SOUNDBOARD_EFFECTS.map((snd) => {
              const isPlaying = activeSoundPlaying === snd.id;
              const Icon = SOUND_ICONS[snd.id] || Volume2;
              return (
                <button
                  key={snd.id}
                  type="button"
                  onClick={() => playEffect(snd)}
                  className={cn(
                    "flex items-center gap-2 p-2 rounded-xl text-left border transition-all cursor-pointer group",
                    isPlaying
                      ? "bg-primary/20 border-primary shadow-xs ring-1 ring-primary"
                      : "bg-muted/40 hover:bg-muted/80 border-border/60 hover:border-primary/40"
                  )}
                >
                  <span className="shrink-0 group-hover:scale-110 transition-transform">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground truncate">{t(snd.name)}</p>
                    <p className="text-xss text-muted-foreground truncate">{t(snd.desc)}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
