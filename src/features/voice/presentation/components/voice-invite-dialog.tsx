import React, { useState } from 'react';
import { UserPlus, Copy, Check, MessageSquare, Send } from 'lucide-react';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { cn } from '@/shared/utils/index';
import { ColonyChannel, Colony } from '@/features/chat/domain/entities/chat-types';
import { DiscordAppDefinition } from '@/features/voice/data/voice-activities';
import { channelWatchStateCache } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';

export interface VoiceInviteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channel: ColonyChannel;
  activeColony?: Colony | null;
  callInviteUrl: string;
  copiedVoiceCallLink?: boolean;
  onCopyCallLink?: () => void;
  currentActiveApp?: DiscordAppDefinition | null;
}

export function VoiceInviteDialog({
  open,
  onOpenChange,
  channel,
  activeColony,
  callInviteUrl,
  copiedVoiceCallLink: externalCopied,
  onCopyCallLink,
  currentActiveApp,
}: VoiceInviteDialogProps) {
  const { t } = useTranslation();
  const [localCopied, setLocalCopied] = useState(false);
  const copied = externalCopied ?? localCopied;

  // Enrich invite link with active video ID if Watch Together is running
  const activeVideoId =
    channelWatchStateCache.get(channel?.id || '')?.videoId ||
    (typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('v') || new URLSearchParams(window.location.search).get('videoId')
      : null);

  const finalCallInviteUrl = React.useMemo(() => {
    if (!callInviteUrl) return '';
    if (
      activeVideoId &&
      (currentActiveApp?.id === 'watch-together' ||
        currentActiveApp?.id === 'youtube' ||
        callInviteUrl.includes('activity=watch-together') ||
        callInviteUrl.includes('activity=youtube')) &&
      !callInviteUrl.includes('&v=')
    ) {
      return `${callInviteUrl}&v=${encodeURIComponent(activeVideoId)}`;
    }
    return callInviteUrl;
  }, [callInviteUrl, activeVideoId, currentActiveApp?.id]);

  const handleCopy = () => {
    if (onCopyCallLink) {
      onCopyCallLink();
    } else if (finalCallInviteUrl) {
      navigator.clipboard.writeText(finalCallInviteUrl);
      setLocalCopied(true);
      toast.success(
        currentActiveApp
          ? t('Link panggilan & aktivitas {{title}} disalin!', {
              title: currentActiveApp.title,
            })
          : t('Link panggilan berhasil disalin!')
      );
      setTimeout(() => setLocalCopied(false), 2000);
    }
  };

  const handleShareWhatsApp = () => {
    const msg = currentActiveApp
      ? t('Halo! Ayo bergabung ke panggilan suara/video saya untuk {{title}} di Anticeil: {{url}}', {
          title: currentActiveApp.title,
          url: finalCallInviteUrl,
        })
      : t('Halo! Ayo bergabung ke panggilan suara/video saya di Anticeil: {{url}}', {
          url: finalCallInviteUrl,
        });
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleShareTelegram = () => {
    const msg = currentActiveApp
      ? t('Ayo gabung ke panggilan suara & video Anticeil & main {{title}}! {{url}}', {
          title: currentActiveApp.title,
          url: finalCallInviteUrl,
        })
      : t('Ayo gabung ke panggilan suara & video Anticeil! {{url}}', {
          url: finalCallInviteUrl,
        });
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(finalCallInviteUrl)}&text=${encodeURIComponent(msg)}`,
      '_blank'
    );
  };

  return (
    <MediumDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('Undang Teman ke Panggilan')}
      description={
        <span className="flex items-center gap-1.5 truncate">
          <span>{activeColony?.name || t('Colony')} • #{channel.name}</span>
          {currentActiveApp && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xss font-semibold bg-primary/15 text-primary border border-primary/20 shrink-0">
              🎮 {currentActiveApp.title}
            </span>
          )}
        </span>
      }
      icon={
        <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <UserPlus className="w-4 h-4" />
        </div>
      }
    >
      <div className="space-y-3.5">
        {/* Compact Helper Note */}
        <p className="text-xs text-muted-foreground leading-relaxed">
          {currentActiveApp
            ? t(
                'Bagikan link ini ke rekan Anda. Saat membuka link, mereka akan otomatis bergabung ke colony, langsung masuk ke panggilan, dan langsung membuka aktivitas {{title}} bersama.',
                { title: currentActiveApp.title },
              )
            : t(
                'Bagikan link ini ke rekan Anda. Saat membuka link, mereka akan otomatis bergabung ke colony dan langsung masuk ke panggilan di channel ini.',
              )}
        </p>

        {/* Reusable Input + Button */}
        <div className="space-y-1.5">
          <label className="text-2xs font-semibold text-muted-foreground tracking-wide">
            {t('Link Panggilan Langsung')}
          </label>
          <div className="flex items-center gap-2">
            <Input
              readOnly
              value={finalCallInviteUrl}
              onClick={(e) => (e.target as HTMLInputElement).select()}
              className="h-9 text-xs font-mono select-all bg-muted/50 border-input-border focus-visible:ring-1"
            />
            <Button
              type="button"
              onClick={handleCopy}
              size="sm"
              className={cn(
                'h-9 px-3.5 text-xs font-semibold transition-all shrink-0 gap-1.5 shadow-sm rounded-lg cursor-pointer',
                copied
                  ? 'bg-primary/80 text-primary-foreground'
                  : 'bg-primary hover:bg-primary/90 text-primary-foreground'
              )}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? t('Tersalin') : t('Salin')}</span>
            </Button>
          </div>
        </div>

        {/* Quick Share Buttons */}
        <div className="space-y-1.5 pt-0.5">
          <label className="text-2xs font-semibold text-muted-foreground tracking-wide">
            {t('Atau Bagikan Cepat Melalui')}
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleShareWhatsApp}
              className="h-8.5 text-xs font-medium gap-1.5 border-border/80 hover:bg-accent hover:text-accent-foreground"
            >
              <MessageSquare className="w-3.5 h-3.5 text-brand-whatsapp shrink-0" />
              <span>WhatsApp</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleShareTelegram}
              className="h-8.5 text-xs font-medium gap-1.5 border-border/80 hover:bg-accent hover:text-accent-foreground"
            >
              <Send className="w-3.5 h-3.5 text-brand-telegram shrink-0" />
              <span>Telegram</span>
            </Button>
          </div>
        </div>
      </div>
    </MediumDialog>
  );
}
