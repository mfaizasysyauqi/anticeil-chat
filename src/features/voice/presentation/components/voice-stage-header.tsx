import { Volume2, MessageSquare, Menu, Sparkles, ShieldCheck, ShieldOff, Copy } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/i18n-context';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import type { CallParticipant } from '@/features/voice/domain/entities/index';

export interface VoiceStageHeaderProps {
  channel: ColonyChannel;
  isStandaloneChannel: boolean;
  isVoiceE2eeActive: boolean;
  voiceTransportMode: 'dave_e2ee' | 'dtls_srtp' | 'disabled';
  voiceVerificationCode: string;
  participants: CallParticipant[];
  currentUser: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    imageUrl?: string | null;
  } | null | undefined;
  currentUserName: string;
  socketId?: string;
  isChatOpen?: boolean;
  onToggleChat?: () => void;
  onToggleActivity?: (open?: boolean) => void;
  onOpenMobileChannels?: () => void;
}

export function VoiceStageHeader({
  channel,
  isStandaloneChannel,
  isVoiceE2eeActive,
  voiceTransportMode,
  voiceVerificationCode,
  participants,
  currentUser,
  currentUserName,
  socketId,
  isChatOpen,
  onToggleChat,
  onToggleActivity,
  onOpenMobileChannels,
}: VoiceStageHeaderProps) {
  const { t } = useTranslation();
  return (
    <div className={cn('h-12 w-full flex items-center justify-between bg-background select-none shrink-0 z-20', CHANNEL_HORIZONTAL_PADDING)}>
      <div className="flex items-center gap-2 min-w-0">
        {onOpenMobileChannels && (
          <button
            type="button"
            onClick={onOpenMobileChannels}
            className="md:hidden h-8 w-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors mr-0.5 cursor-pointer shrink-0"
            title={t('Buka Menu Sidebar')}
            aria-label={t('Buka Menu Sidebar')}
          >
            <Menu className="w-5 h-5 text-foreground" />
          </button>
        )}
        <Volume2 className="w-5 h-5 text-muted-foreground shrink-0" />
        <span className="text-sm font-bold text-foreground truncate max-w-[140px] sm:max-w-[200px]">
          {channel.name}
        </span>
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xss font-semibold border transition-colors cursor-pointer shrink-0',
                isStandaloneChannel
                  ? 'border-accent-cyan/40 text-accent-cyan-text bg-accent-cyan/10 hover:border-accent-cyan/70'
                  : isVoiceE2eeActive
                    ? 'border-success/40 text-success-text bg-transparent hover:border-success/70'
                    : voiceTransportMode === 'dtls_srtp'
                      ? 'border-info/35 text-info-text bg-transparent hover:border-info/60'
                      : 'border-border text-muted-foreground bg-transparent hover:border-foreground/40',
              )}
              title={
                isStandaloneChannel
                  ? t('Mode Standalone — berjalan di luar voice channel mana pun')
                  : isVoiceE2eeActive
                    ? t('Voice & Video End-to-End Encrypted (DAVE Protocol)')
                    : voiceTransportMode === 'dtls_srtp'
                      ? t('Media terenkripsi transport DTLS-SRTP (DAVE E2EE aktif pada LiveKit SFU)')
                      : t('Voice E2EE Dinonaktifkan')
              }
            >
              {isStandaloneChannel ? (
                <Sparkles className="w-3 h-3 shrink-0" />
              ) : isVoiceE2eeActive || voiceTransportMode === 'dtls_srtp' ? (
                <ShieldCheck className="w-3 h-3 shrink-0" />
              ) : (
                <ShieldOff className="w-3 h-3 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {isStandaloneChannel
                  ? t('Standalone')
                  : isVoiceE2eeActive
                    ? 'DAVE E2EE'
                    : voiceTransportMode === 'dtls_srtp'
                      ? 'DTLS-SRTP'
                      : t('E2EE Off')}
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72 p-3.5 space-y-2.5 text-xs">
            {isStandaloneChannel ? (
              <>
                <div className="flex items-center gap-2 font-bold text-foreground">
                  <Sparkles className="w-4 h-4 text-accent-cyan-text shrink-0" />
                  <span>{t('Mode Standalone (Non-Channel)')}</span>
                </div>
                <p className="text-2xs text-muted-foreground leading-relaxed">
                  {t('Anda menggunakan panggung voice secara standalone tanpa bergabung ke voice channel Colony mana pun. Kamera, mikrofon, screen share, dan Atlas Copilot tetap aktif secara lokal.')}
                </p>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 font-bold text-foreground">
                  {isVoiceE2eeActive ? (
                    <ShieldCheck className="w-4 h-4 text-success-text shrink-0" />
                  ) : voiceTransportMode === 'dtls_srtp' ? (
                    <ShieldCheck className="w-4 h-4 text-info-text shrink-0" />
                  ) : (
                    <ShieldOff className="w-4 h-4 text-muted-foreground shrink-0" />
                  )}
                  <span>
                    {isVoiceE2eeActive
                      ? t('Voice & Video E2EE Aktif (DAVE)')
                      : voiceTransportMode === 'dtls_srtp'
                        ? t('Enkripsi Transport DTLS-SRTP')
                        : t('Voice E2EE Nonaktif')}
                  </span>
                </div>
                <p className="text-2xs text-muted-foreground leading-relaxed">
                  {isVoiceE2eeActive
                    ? t('Audio, video, dan screen share terenkripsi ujung-ke-ujung. Pesan teks tetap tidak memakai E2EE agar sistem moderasi dan bot tetap berjalan.')
                    : voiceTransportMode === 'dtls_srtp'
                      ? t('Koneksi WebRTC peer-to-peer ini terenkripsi transport DTLS-SRTP. Frame E2EE penuh (DAVE Protocol) aktif otomatis pada saluran LiveKit SFU.')
                      : t('Aktifkan Voice End-to-end Encryption di Data & Privasi untuk mengenkripsi panggilan suara & video.')}
                </p>
                {isVoiceE2eeActive && voiceVerificationCode && (
                  <div className="p-2.5 rounded-lg border border-border bg-muted/30 space-y-1.5">
                    <div className="flex items-center justify-between text-xss font-semibold text-muted-foreground uppercase tracking-wider">
                      <span>{t('Kode Verifikasi Panggilan')}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(voiceVerificationCode);
                          toast.success(t('Kode verifikasi suara disalin!'));
                        }}
                        className="inline-flex items-center gap-1 text-primary hover:underline cursor-pointer"
                      >
                        <Copy className="w-2.5 h-2.5" />
                        {t('Salin')}
                      </button>
                    </div>
                    <div className="font-mono text-2xs font-bold text-foreground tracking-wider break-words">
                      {voiceVerificationCode}
                    </div>
                  </div>
                )}
              </>
            )}
          </PopoverContent>
        </Popover>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div className="flex items-center -space-x-1.5 overflow-hidden">
          {participants
            .filter(
              (p) =>
                p.userId !== currentUser?.id &&
                p.socketId !== socketId &&
                (!p.userName || p.userName.toLowerCase() !== currentUserName.toLowerCase())
            )
            .slice(0, 3)
            .map((p) => (
              <CommunityAvatar
                key={p.socketId}
                name={p.userName}
                imageUrl={p.userAvatar}
                size={24}
                showStatus={false}
                tooltipText={p.userName}
                className="ring-2 ring-background shrink-0"
              />
            ))}
          <CommunityAvatar
            name={currentUserName}
            imageUrl={currentUser?.imageUrl}
            size={24}
            showStatus={false}
            tooltipText={`${currentUserName} (Anda)`}
            className="ring-2 ring-background shrink-0"
          />
        </div>

        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => {
                  if (onToggleChat) {
                    onToggleChat();
                  } else if (isStandaloneChannel) {
                    toast.info(t('Mode Standalone: tidak terhubung ke channel mana pun.'));
                  } else if (onToggleActivity) {
                    onToggleActivity();
                  } else {
                    toast.info(t('Obrolan teks suara'));
                  }
                }}
                className={cn(
                  'p-1.5 rounded-lg transition-colors cursor-pointer',
                  isChatOpen
                    ? 'bg-primary/20 text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/60',
                )}
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs font-semibold">
              {isChatOpen ? t('Sembunyikan Obrolan') : t('Buka Obrolan Suara')}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  );
}
