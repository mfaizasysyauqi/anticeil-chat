import React, { useState, useEffect, useMemo } from 'react';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { openUserProfilePopup } from '@/features/profile/data/profile-constants';
import {
  Pin,
  MessageSquare,
  Reply,
  Trash2,
  Paperclip,
  Check,
  ExternalLink,
  Layers,
  Palette,
  Crown,
  ScreenShare,
  Sparkles,
  Gamepad2,
  Bot,
  Eye,
  EyeOff,
  Pencil,
  Download,
  ShieldAlert,
  Radio,
  Flag,
  Languages,
  Loader2,
} from 'lucide-react';
import { isTriviallyUntranslatableText } from '../../services/translation-service';
import type { MessageTranslationViewState } from '../../hooks/use-chat-translations';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  usePermissionsSettings,
  usePrivacySettings,
  resolveMediaFilterDecision,
  resolveSafeDmTextWarning,
  type SensitiveLevel,
  type SensitiveAction,
} from '@/features/user-settings/lib/permissions-evaluator';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { CommunityAvatar } from '@/chat/chat-avatar';
import { RoleBadge } from '@/features/members';
import { renderFormattedMessage, DecryptedMessageText } from '../../utils/format-message';
import { VoiceNotePlayer } from './voice-note-player';
import { DiscordPollCard } from './discord-poll-card';
import { colonyApi } from '@/chat/chat-api';
import { useCachedMedia } from '@/lib/media-vault';
import { YouTubeIcon } from '@/features/voice/data/voice-activities';
import type { ColonyAttachment, ColonyChannel, ColonyMessage, ColonyRole, DiscordPollData } from '@/chat/chat-types';
import { formatPlanIdr, getPaidPlanById } from '@/features/billing/lib/plan-entitlements';

export interface MessageItemProps {
  msg: ColonyMessage;
  currentUser: any;
  activeChannel: ColonyChannel | null;
  activeColony?: any;
  friendsList?: any[];
  claimedGifts: Record<string, boolean>;
  setClaimedGifts: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  onToggleReaction: (messageId: string, emoji: string, opts?: { isSuper?: boolean }) => void;
  onTogglePin: (messageId: string) => void;
  onReply?: (message: ColonyMessage) => void;
  onStartThread: (initialName: string, initialContent: string) => void;
  onEditMessage?: (messageId: string, newContent: string) => void;
  onDeleteMessage: (messageId: string, scope?: 'me' | 'everyone') => void;
  onJoinActivity?: (appId: string, channelId?: string) => void;
  onJumpToMessage?: (messageId: string) => void;
  activeActivityAppId?: string | null;
  activeCallChannelId?: string | null;
  members?: any[];
  allMessages?: ColonyMessage[];
  translationEntry?: MessageTranslationViewState;
  isTranslating?: boolean;
  onTranslateMessage?: (msg: ColonyMessage) => void;
  onHideTranslation?: (messageId: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

interface AppVisualInfo {
  name: string;
  bg: string;
  gradient: string;
  type: 'youtube' | 'tradingview' | 'whiteboard' | 'chess' | 'screenshare' | 'platform' | 'wordle' | 'default';
}

function getAppVisualInfo(appId?: string, fallbackIdentifier?: string): AppVisualInfo {
  const raw = `${appId || ''} ${fallbackIdentifier || ''}`.toLowerCase();
  if (raw.includes('watch-together') || raw.includes('youtube') || raw.includes('▶')) {
    return {
      name: 'Watch Together',
      bg: 'bg-qr-bg',
      gradient: 'from-destructive-solid via-destructive-800 via-70% to-destructive-950 border-destructive/35',
      type: 'youtube',
    };
  }
  if (raw.includes('tradingview') || raw.includes('trading') || raw.includes('chart') || raw.includes('📈')) {
    return {
      name: 'TradingView Charts',
      bg: 'bg-brand-tradingview-surface',
      gradient: 'from-brand-tradingview-surface via-info-900/75 via-70% to-info-950 border-info/30',
      type: 'tradingview',
    };
  }
  if (raw.includes('whiteboard') || raw.includes('jamspace') || raw.includes('🎨')) {
    return {
      name: 'Jamspace Whiteboard',
      bg: 'bg-info-solid',
      gradient: 'from-info-solid via-info-800 via-70% to-info-950 border-info/35',
      type: 'whiteboard',
    };
  }
  if (raw.includes('chess') || raw.includes('catur') || raw.includes('👑') || raw.includes('♟')) {
    return {
      name: 'Anticeil Chess',
      bg: 'bg-warning-solid',
      gradient: 'from-warning-solid via-warning-800 via-70% to-warning-950 border-warning/35',
      type: 'chess',
    };
  }
  if (raw.includes('screenshare') || raw.includes('screen') || raw.includes('layar') || raw.includes('🖥')) {
    return {
      name: 'Share Screen',
      bg: 'bg-accent-purple',
      gradient: 'from-accent-purple via-accent-indigo via-70% to-info-950 border-accent-purple/35',
      type: 'screenshare',
    };
  }
  if (raw.includes('flow') || raw.includes('platform') || raw.includes('anticeil') || raw.includes('✨')) {
    return {
      name: 'Anticeil Flow',
      bg: 'bg-primary',
      gradient: 'from-primary via-accent-indigo via-70% to-info-950 border-primary/35',
      type: 'platform',
    };
  }
  if (raw.includes('wordle')) {
    return {
      name: 'Wordle',
      bg: 'bg-success-solid',
      gradient: 'from-success-solid via-success-800 via-70% to-success-950 border-success/35',
      type: 'wordle',
    };
  }
  return {
    name: 'App Activity',
    bg: 'bg-primary',
    gradient: 'from-muted via-card to-popover border-border/80',
    type: 'default',
  };
}

function renderAppIcon(type: AppVisualInfo['type'], size: 'xs' | 'sm' | 'md' | 'lg' = 'md') {
  const iconClass = size === 'xs' ? 'w-2.5 h-2.5' : size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-6 h-6' : 'w-5 h-5';
  const ytClass = size === 'xs' ? 'w-2.5 h-2.5' : size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-8 h-8' : 'w-6 h-6';

  if (type === 'youtube') {
    return <YouTubeIcon className={ytClass} />;
  }
  if (type === 'tradingview') {
  return (
      <svg className={cn(iconClass, 'text-brand-tradingview fill-current')} viewBox="0 0 24 24">
        <path d="M15.865 8.279a2.452 2.452 0 1 1-4.904 0a2.452 2.452 0 0 1 4.904 0M9.75 6H0v4.904h4.846v7.269H9.75Zm8.596 0H24l-5.106 12.173H13.24z" />
      </svg>
    );
  }
  if (type === 'whiteboard') {
    return <Palette className={cn(iconClass, 'text-info-foreground')} />;
  }
  if (type === 'chess') {
    return <Crown className={cn(iconClass, 'text-warning-foreground')} />;
  }
  if (type === 'screenshare') {
    return <ScreenShare className={cn(iconClass, 'text-accent-purple-foreground')} />;
  }
  if (type === 'platform') {
    return <Sparkles className={cn(iconClass, 'text-primary-foreground')} />;
  }
  if (type === 'wordle') {
    if (size === 'xs') {
  return (
        <div className="w-2.5 h-2.5 grid grid-cols-2 gap-0.5 p-0.5 bg-scrim rounded-[2px]">
          <div className="bg-success-solid" />
          <div className="bg-warning-solid" />
        </div>
      );
    }
  return (
      <div className="w-5 h-5 grid grid-cols-3 gap-0.5 p-0.5 bg-scrim rounded-[3px]">
        <div className="bg-success-solid rounded-[0.5px]" />
        <div className="bg-success-solid rounded-[0.5px]" />
        <div className="bg-success-solid rounded-[0.5px]" />
        <div className="bg-warning-solid rounded-[0.5px]" />
        <div className="bg-muted-foreground rounded-[0.5px]" />
        <div className="bg-success-solid rounded-[0.5px]" />
      </div>
    );
  }
  return <Gamepad2 className={cn(iconClass, 'text-primary-foreground')} />;
}

function ChatAttachmentMedia({
  att,
  t,
  filterDecision,
}: {
  att: ColonyAttachment;
  t: (key: string, params?: Record<string, any>) => string;
  filterDecision?: { sensitivity: SensitiveLevel | null; action: SensitiveAction };
}) {
  const { displayUrl, isLocalCached, isExpired, isDownloading, downloadNow } = useCachedMedia(att);
  const [revealedSensitive, setRevealedSensitive] = useState(false);

  const renderExpiredBadge = () => (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-muted/40 border border-dashed border-border/60 text-xs text-muted-foreground select-none">
      <Paperclip className="w-3.5 h-3.5 shrink-0 opacity-70" />
      <span className="italic">{t('Media telah kedaluwarsa')}</span>
      {att.name && (
        <span className="text-[11px] opacity-70 truncate max-w-[180px]">
          • {att.name}
        </span>
      )}
    </div>
  );

  if (att.type === 'audio' || att.type === 'voice-note') {
  return (
      <VoiceNotePlayer
        attachment={att}
        url={att.url}
        name={att.name}
        duration={att.duration}
      />
    );
  }

  if (filterDecision?.action === 'block' && (att.type === 'image' || att.type === 'video')) {
  return (
      <div className="inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-destructive/10 border border-destructive/30 text-xs text-destructive-text select-none max-w-sm">
        <ShieldAlert className="w-4 h-4 shrink-0 text-destructive-text" />
        <div className="min-w-0">
          <div className="font-semibold text-[11px] text-destructive-text">
            {filterDecision.sensitivity === 'graphic'
              ? t('Media grafis diblokir oleh Filter Konten')
              : t('Media dewasa diblokir oleh Filter Konten')}
          </div>
          <div className="text-[10px] text-destructive-text/80">
            {t('Ubah pengaturan di Izin Pesan > Filter Konten bila perlu.')}
          </div>
        </div>
      </div>
    );
  }

  if (isExpired) {
    return renderExpiredBadge();
  }

  const shouldBlur = filterDecision?.action === 'blur' && !revealedSensitive;

  if (att.type === 'image') {
    if (!displayUrl) {
      return isDownloading ? (
        <div className="w-52 h-36 rounded-md border border-border/60 bg-muted/40 animate-pulse" />
      ) : (
        renderExpiredBadge()
      );
    }
  return (
      <div className="relative inline-block overflow-hidden rounded-md border border-border/60">
        <img
          src={displayUrl}
          alt={att.name}
          className={cn(
            'max-h-60 rounded-md object-cover transition-all duration-200',
            shouldBlur && 'blur-2xl scale-105 select-none pointer-events-none',
          )}
        />
        {filterDecision?.action === 'blur' && (
          <button
            type="button"
            onClick={() => setRevealedSensitive((v) => !v)}
            className={cn(
              'cursor-pointer transition-all flex items-center gap-1.5 text-xs font-semibold',
              shouldBlur
                ? 'absolute inset-0 bg-scrim/75 backdrop-blur-xs text-scrim-foreground justify-center px-3'
                : 'absolute top-2 right-2 bg-scrim/85 hover:bg-scrim text-scrim-foreground px-2 py-1 rounded-md text-[10px]',
            )}
          >
            {shouldBlur ? <Eye className="w-4 h-4 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
            <span>
              {shouldBlur
                ? t('Konten Sensitif — Klik untuk Tampilkan')
                : t('Sembunyikan')}
            </span>
          </button>
        )}
      </div>
    );
  }

  if (att.type === 'video') {
    if (!displayUrl) {
      return isDownloading ? (
        <div className="w-64 h-40 rounded-md border border-border/60 bg-muted/40 animate-pulse" />
      ) : (
        renderExpiredBadge()
      );
    }
  return (
      <div className="relative inline-block overflow-hidden rounded-md border border-border/60">
        <video
          src={displayUrl}
          controls={!shouldBlur}
          preload="metadata"
          className={cn(
            'max-h-72 max-w-md rounded-md transition-all duration-200',
            shouldBlur && 'blur-2xl scale-105 pointer-events-none',
          )}
        />
        {filterDecision?.action === 'blur' && (
          <button
            type="button"
            onClick={() => setRevealedSensitive((v) => !v)}
            className={cn(
              'cursor-pointer transition-all flex items-center gap-1.5 text-xs font-semibold',
              shouldBlur
                ? 'absolute inset-0 bg-scrim/75 backdrop-blur-xs text-scrim-foreground justify-center px-3'
                : 'absolute top-2 right-2 bg-scrim/85 hover:bg-scrim text-scrim-foreground px-2 py-1 rounded-md text-[10px]',
            )}
          >
            {shouldBlur ? <Eye className="w-4 h-4 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
            <span>
              {shouldBlur
                ? t('Video Sensitif — Klik untuk Tampilkan')
                : t('Sembunyikan')}
            </span>
          </button>
        )}
      </div>
    );
  }

  const handleDownloadFile = async () => {
    const targetUrl = displayUrl || (await downloadNow());
    if (!targetUrl) {
      toast.error(t('Media telah kedaluwarsa'));
      return;
    }
    const a = document.createElement('a');
    a.href = targetUrl;
    a.download = att.name || 'file';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <button
      type="button"
      onClick={() => void handleDownloadFile()}
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-muted/60 hover:bg-muted/80 border border-border/40 text-xs transition-colors cursor-pointer"
      title={isLocalCached ? t('Tersimpan di perangkat') : t('Unduh & simpan lokal')}
    >
      <Paperclip className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
      <span className="truncate max-w-[220px]">{att.name}</span>
      {att.size && <span className="text-[10px] text-muted-foreground shrink-0">({att.size})</span>}
      <Download
        className={cn(
          'w-3.5 h-3.5 shrink-0',
          isDownloading
            ? 'animate-bounce text-primary'
            : isLocalCached
            ? 'text-success-text'
            : 'text-muted-foreground',
        )}
      />
    </button>
  );
}

export function MessageItem({
  msg,
  currentUser,
  activeChannel,
  activeColony,
  friendsList = [],
  claimedGifts,
  setClaimedGifts,
  onToggleReaction,
  onTogglePin,
  onReply,
  onStartThread,
  onEditMessage,
  onDeleteMessage,
  onJoinActivity,
  onJumpToMessage,
  activeActivityAppId,
  activeCallChannelId,
  members = [],
  allMessages = [],
  translationEntry,
  isTranslating = false,
  onTranslateMessage,
  onHideTranslation,
  t,
}: MessageItemProps) {
  const perms = usePermissionsSettings();
  const privacy = usePrivacySettings();
  const [revealSafeDmText, setRevealSafeDmText] = useState(false);
  const [hasWavedWelcome, setHasWavedWelcome] = useState(false);
  const [isSendingWelcomeWave, setIsSendingWelcomeWave] = useState(false);
  const [isDeleteMenuOpen, setIsDeleteMenuOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(msg.content);
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);
  const [reportReason, setReportReason] = useState(() => t('Spam atau penipuan / phishing'));
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const isOwnMessage = Boolean(
    currentUser &&
      ((currentUser.id && msg.senderId === currentUser.id) ||
        (currentUser.email &&
          msg.senderEmail &&
          msg.senderEmail.toLowerCase() === currentUser.email.toLowerCase())),
  );
  const isDmMsg = Boolean(
    activeChannel?.isDirectMessage ||
      activeChannel?.category === 'DIRECT MESSAGES' ||
      /^(dm[-_]|gdm[-_])/i.test(String(activeChannel?.id || '')),
  );
  const isFriendSender = useMemo(() => {
    if (isOwnMessage) return true;
    return friendsList.some(
      (f) =>
        f?.id === msg.senderId ||
        (msg.senderEmail && f?.email && String(f.email).toLowerCase() === msg.senderEmail.toLowerCase()),
    );
  }, [isOwnMessage, friendsList, msg.senderId, msg.senderEmail]);
  const safeDmTextWarning = useMemo(
    () =>
      resolveSafeDmTextWarning({
        message: msg,
        isDm: isDmMsg,
        isFriendSender,
        isOwnMessage,
        safeDirectMessaging: privacy.safeDirectMessaging,
      }),
    [msg, isDmMsg, isFriendSender, isOwnMessage, privacy.safeDirectMessaging],
  );
  const activityAtt = msg.attachments?.find((a) => a.type === 'activity');
  const act = activityAtt?.activityData;
  const actInfo = useMemo(() => (act ? getAppVisualInfo(act.appId, act.icon || act.name) : null), [act]);

  // Detect Discord poll data or parse legacy poll text
  const pollData = useMemo<DiscordPollData | null>(() => {
    if (msg.poll) return msg.poll;
    const pollAtt = msg.attachments?.find((a) => a.type === 'poll' && a.pollData);
    if (pollAtt?.pollData) return pollAtt.pollData;

    // Backward-compatibility: parse legacy text polls (📊 **POLL: Question**)
    if (msg.content && msg.content.includes('POLL:')) {
      const lines = msg.content.split('\n').map((l) => l.trim()).filter(Boolean);
      const qLine = lines.find((l) => l.includes('POLL:'));
      if (qLine) {
        const qMatch = qLine.match(/📊?\s*\*\*?POLL:\s*(.*?)\*\*?/i);
        const question = qMatch ? qMatch[1].trim() : t('Jajak Pendapat');
        const answerLines = lines.filter((l) => /^[0-9️⃣🔟▫️]+\s+/.test(l));
        if (answerLines.length >= 2) {
          const answers = answerLines.map((l, i) => {
            const clean = l.replace(/^[0-9️⃣🔟▫️]+\s+/, '').trim();
            return { id: i + 1, text: clean, votes: [] };
          });
          return {
            question,
            answers,
            allowMultiselect: false,
            durationHours: 24,
          };
        }
      }
    }
    return null;
  }, [msg.poll, msg.attachments, msg.content]);

  const [currentPoll, setCurrentPoll] = useState<DiscordPollData | null>(pollData);

  useEffect(() => {
    setCurrentPoll(pollData);
  }, [pollData]);

  const replyAvatar = useMemo(() => {
    if (!msg.replyTo) return null;
    if (msg.replyTo.senderAvatar) return msg.replyTo.senderAvatar;

    if (msg.replyTo.senderId === currentUser?.id) {
      return currentUser?.imageUrl || currentUser?.avatarUrl || null;
    }

    if (
      msg.replyTo.senderId === 'atlas_agent' ||
      msg.replyTo.senderName?.toLowerCase().includes('atlas')
    ) {
      return '/atlas-head.png';
    }

    const foundMember = members?.find(
      (m) =>
        m.id === msg.replyTo?.senderId ||
        (m.username && msg.replyTo?.senderUsername && m.username.replace(/^@/, '').toLowerCase() === msg.replyTo.senderUsername.replace(/^@/, '').toLowerCase()) ||
        m.name === msg.replyTo?.senderName
    );
    if (foundMember) {
      return foundMember.avatar || foundMember.imageUrl || foundMember.avatarUrl || null;
    }

    if (allMessages && allMessages.length > 0) {
      const referencedMsg = allMessages.find((m) => m.id === msg.replyTo?.id);
      if (referencedMsg?.senderAvatar) return referencedMsg.senderAvatar;

      const sameSenderMsg = allMessages.find(
        (m) => m.senderId === msg.replyTo?.senderId && m.senderAvatar
      );
      if (sameSenderMsg?.senderAvatar) return sameSenderMsg.senderAvatar;
    }

    return null;
  }, [msg.replyTo, currentUser, members, allMessages]);

  const canOpenSenderProfile = Boolean(
    msg.senderId && msg.senderId !== 'atlas_agent' && msg.senderId !== 'system',
  );

  const handleOpenSenderProfile = () => {
    if (!canOpenSenderProfile || !msg.senderId) return;
    const matchedMember = members?.find((m) => String(m.id) === String(msg.senderId));
    openUserProfilePopup({
      userId: msg.senderId,
      member: matchedMember || {
        id: msg.senderId,
        name: msg.senderName,
        username: (msg as any).senderUsername,
        avatar: msg.senderAvatar,
        email: msg.senderEmail,
        role: msg.senderRole,
        displayNameStyle: (msg as any).senderDisplayNameStyle,
      },
      anchor: 'center',
      source: 'chat',
    });
  };
  return (
    <div className="flex flex-col">
                  {/* Discord Reply Quote Spine */}
                  {msg.replyTo && (
                    <div
                      onClick={() => msg.replyTo?.id && onJumpToMessage?.(msg.replyTo.id)}
                      className="group/reply flex items-center gap-1.5 text-[11px] text-muted-foreground mb-1 select-none pl-6 relative cursor-pointer hover:text-foreground transition-colors max-w-full"
                      title={t('Klik untuk melompat ke pesan yang dibalas')}
                    >
                      <div className="absolute left-2.5 top-2 w-3.5 h-3 rounded-tl-md border-t-2 border-l-2 border-muted-foreground/40 pointer-events-none group-hover/reply:border-foreground/60 transition-colors" />
                      <CommunityAvatar
                        name={msg.replyTo.senderName || t('Pengguna')}
                        imageUrl={replyAvatar}
                        size={16}
                        className="shrink-0"
                        showStatus={false}
                      />
                      <span className="font-semibold text-foreground/90 shrink-0 group-hover/reply:underline">
                        @{msg.replyTo.senderUsername?.replace(/^@/, '').trim() ||
                          (msg.replyTo as any)?.username?.replace(/^@/, '').trim() ||
                          members?.find((m) => m.id === msg.replyTo?.senderId)?.username?.replace(/^@/, '').trim() ||
                          (msg.replyTo.senderId === currentUser?.id ? currentUser?.username?.replace(/^@/, '').trim() : null) ||
                          msg.replyTo.senderName}
                      </span>
                      <span className="truncate max-w-[320px] sm:max-w-[480px] md:max-w-[650px] pr-1.5 text-muted-foreground/80 group-hover/reply:text-foreground/90 transition-colors">
                        {msg.replyTo.content ? (
                          <DecryptedMessageText content={msg.replyTo.content} channelId={msg.channelId} inline />
                        ) : (
                          t('[Lampiran]')
                        )}
                      </span>
                    </div>
                  )}

                  {/* Discord Command Header / Interaction spine with Click to see command */}
                  {act && actInfo && (
                    <div
                      onClick={() => onJumpToMessage?.(msg.id)}
                      className="group/cmd flex items-center gap-1.5 text-[11px] text-muted-foreground mb-1 select-none pl-6 relative cursor-pointer hover:text-foreground transition-colors"
                      title={t('Klik untuk melihat pesan command')}
                    >
                      {/* Curved spine connector line */}
                      <div className="absolute left-2.5 top-2 w-3.5 h-3 rounded-tl-md border-t-2 border-l-2 border-border/80 pointer-events-none group-hover/cmd:border-foreground/60 transition-colors" />
                      {/* App icon badge */}
                      <div className={cn('w-4 h-4 rounded-full flex items-center justify-center shrink-0 shadow-2xs overflow-hidden', actInfo.type === 'youtube' ? 'bg-qr-bg p-0.5' : actInfo.bg)}>
                        {renderAppIcon(actInfo.type, 'xs')}
                      </div>
                      <span className="bg-primary text-primary-foreground text-[9px] font-bold px-1 py-0.2 rounded-[3px] flex items-center gap-0.5 leading-none shadow-2xs">
                        <Check className="w-2 h-2 stroke-[3]" />
                        <span>{t('APP')}</span>
                      </span>
                      <span className="font-semibold text-foreground/90 group-hover/cmd:underline">
                        {act.name}
                      </span>
                      <span className="font-semibold text-primary group-hover/cmd:underline flex items-center gap-1">
                        <svg className="w-3 h-3 fill-current shrink-0" viewBox="0 0 24 24">
                          <path d="M7 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm10 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm-10 10a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm10 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" />
                        </svg>
                        {t('Launch')}
                      </span>
                    </div>
                  )}

                  <div
                    id={`msg-${msg.id}`}
                    className={cn(
                      'group relative flex gap-3 px-2 py-1.5 -mx-2 rounded-lg hover:bg-muted/40 transition-colors',
                      msg.isPinned && 'border-l-2 border-primary bg-primary/5',
                    )}
                  >
                    {/* Sender Avatar: If Activity, show App Logo */}
                    {act && actInfo ? (
                      <div
                        className={cn(
                          'w-[38px] h-[38px] rounded-full flex items-center justify-center shrink-0 mt-0.5 shadow-md border border-border overflow-hidden',
                          actInfo.type === 'youtube' ? 'bg-qr-bg p-1.5' : actInfo.bg,
                        )}
                        title={act.name}
                      >
                        {renderAppIcon(actInfo.type, 'md')}
                      </div>
                    ) : canOpenSenderProfile ? (
                      <button
                        type="button"
                        onClick={handleOpenSenderProfile}
                        className="shrink-0 mt-0.5 rounded-full cursor-pointer text-left focus:outline-hidden"
                        title={t('Lihat Profil Pengguna')}
                      >
                        <CommunityAvatar
                          name={msg.senderName}
                          email={msg.senderEmail}
                          imageUrl={msg.senderAvatar}
                          size={38}
                        />
                      </button>
                    ) : (
                      <CommunityAvatar
                        name={msg.senderName}
                        email={msg.senderEmail}
                        imageUrl={msg.senderAvatar}
                        size={38}
                        className="shrink-0 mt-0.5"
                      />
                    )}

                    {/* Message Body */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        {act ? (
                          <span className="text-xs font-semibold text-foreground hover:underline cursor-pointer">
                            {act.name}
                          </span>
                        ) : canOpenSenderProfile ? (
                          <button
                            type="button"
                            onClick={handleOpenSenderProfile}
                            className="text-left cursor-pointer focus:outline-hidden"
                          >
                            <DisplayNameText
                              name={msg.senderName}
                              userId={msg.senderId}
                              displayNameStyle={(msg as any).senderDisplayNameStyle}
                              className="text-xs font-semibold text-foreground hover:underline cursor-pointer"
                            />
                          </button>
                        ) : (
                          <DisplayNameText
                            name={msg.senderName}
                            userId={msg.senderId}
                            displayNameStyle={(msg as any).senderDisplayNameStyle}
                            className="text-xs font-semibold text-foreground"
                          />
                        )}
                        {msg.senderId === 'atlas_agent' ? (
                          <span className="bg-info/20 text-info-text border border-info/30 text-[9px] font-bold px-1.5 py-0.5 rounded-[4px] flex items-center gap-1 leading-none shadow-xs uppercase">
                            <Bot className="w-2.5 h-2.5" />
                            <span>{t('AI AGENT')}</span>
                          </span>
                        ) : msg.senderId === 'system' || msg.senderRole === 'system' ? (
                          <span className="bg-success/15 text-success-text border border-success/30 text-[9px] font-bold px-1.5 py-0.5 rounded-[4px] flex items-center gap-1 leading-none shadow-xs uppercase">
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>{t('SYSTEM')}</span>
                          </span>
                        ) : act ? (
                          <span className="bg-primary text-primary-foreground text-[9px] font-bold px-1.5 py-0.5 rounded-[4px] flex items-center gap-0.5 leading-none shadow-xs">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                            <span>{t('APP')}</span>
                          </span>
                        ) : (
                          <RoleBadge role={msg.senderRole as ColonyRole} />
                        )}
                        {msg.isPinned && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-primary font-semibold bg-primary/10 px-1.5 py-0.5 rounded">
                            <Pin className="w-2.5 h-2.5" /> {t('Tersemat')}
                          </span>
                        )}
                        {msg.crosspostSource && (
                          <span
                            className="inline-flex items-center gap-1 text-[10px] text-info-text font-semibold bg-info/10 border border-info/20 px-1.5 py-0.5 rounded"
                            title={t('Cross-post otomatis dari {{colony}} #{{channel}}', {
                              colony: msg.crosspostSource.sourceColonyName,
                              channel: msg.crosspostSource.sourceChannelName,
                            })}
                          >
                            <Radio className="w-2.5 h-2.5" />
                            <span>
                              {t('Diikuti dari #{{channel}} • {{colony}}', {
                                channel: msg.crosspostSource.sourceChannelName,
                                colony: msg.crosspostSource.sourceColonyName,
                              })}
                            </span>
                          </span>
                        )}
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="mt-1 space-y-1.5">
                          <textarea
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                e.preventDefault();
                                setIsEditing(false);
                                setEditDraft(msg.content);
                              } else if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                const trimmed = editDraft.trim();
                                if (trimmed && trimmed !== msg.content) {
                                  onEditMessage?.(msg.id, trimmed);
                                }
                                setIsEditing(false);
                              }
                            }}
                            rows={Math.min(6, Math.max(1, editDraft.split('\n').length))}
                            autoFocus
                            className="w-full rounded-md bg-muted/60 border border-border px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-none"
                          />
                          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                            <span>{t('escape untuk batal • enter untuk simpan')}</span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsEditing(false);
                                  setEditDraft(msg.content);
                                }}
                                className="hover:text-foreground transition-colors cursor-pointer"
                              >
                                {t('Batal')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const trimmed = editDraft.trim();
                                  if (trimmed && trimmed !== msg.content) {
                                    onEditMessage?.(msg.id, trimmed);
                                  }
                                  setIsEditing(false);
                                }}
                                className="text-primary font-medium hover:underline cursor-pointer"
                              >
                                {t('Simpan')}
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : msg.content && (!currentPoll || !msg.content.includes('POLL:')) ? (
                        safeDmTextWarning && !revealSafeDmText ? (
                          <div className="my-1 flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-warning/30 bg-warning/10 text-xs text-warning-text">
                            <span className="flex items-center gap-2 min-w-0">
                              <ShieldAlert className="w-3.5 h-3.5 text-warning-text shrink-0" />
                              <span className="truncate">
                                {safeDmTextWarning === 'suspicious'
                                  ? t('Tautan atau pesan mencurigakan disembunyikan oleh Safe DM.')
                                  : t('Konten DM sensitif disembunyikan oleh Safe DM.')}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setRevealSafeDmText(true)}
                              className="shrink-0 text-[11px] font-semibold text-warning-text hover:underline cursor-pointer"
                            >
                              {t('Tampilkan')}
                            </button>
                          </div>
                        ) : (
                          <div className="text-xs leading-relaxed text-foreground/90 break-words">
                            <DecryptedMessageText
                              content={msg.content}
                              channelId={msg.channelId}
                              warnUnverifiedLinks={Boolean(
                                activeColony &&
                                  activeColony.id !== 'anticeil' &&
                                  activeColony.safetySettings?.dmSpamProtection?.warnUnverifiedLinks !== false,
                              )}
                            />
                            {msg.editedAt && (
                              <span className="ml-1.5 text-[10px] text-muted-foreground/70 select-none">
                                ({t('diedit')})
                              </span>
                            )}
                            {onTranslateMessage &&
                              !isOwnMessage &&
                              msg.senderRole !== 'system' &&
                              !translationEntry?.visible &&
                              !isTriviallyUntranslatableText(msg.content) && (
                                <button
                                  type="button"
                                  disabled={isTranslating}
                                  onClick={() => onTranslateMessage(msg)}
                                  className="ml-2 inline-flex items-center gap-1 text-[10px] text-muted-foreground/80 hover:text-primary transition-colors cursor-pointer select-none"
                                >
                                  {isTranslating ? (
                                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                  ) : (
                                    <Languages className="w-2.5 h-2.5" />
                                  )}
                                  <span>{isTranslating ? t('Menerjemahkan...') : t('Lihat Terjemahan')}</span>
                                </button>
                              )}
                            {translationEntry?.visible && (
                              <div className="mt-1.5 pl-2.5 border-l-2 border-primary/50 bg-primary/[0.04] rounded-r-md py-1 pr-2 space-y-0.5">
                                <p className="text-xs text-foreground/90 leading-relaxed break-words">
                                  {translationEntry.sameLanguage
                                    ? t('Teks sudah dalam bahasa target.')
                                    : translationEntry.translatedText}
                                </p>
                                <div className="flex items-center gap-2 text-[10px] text-muted-foreground select-none">
                                  <span className="flex items-center gap-1">
                                    <Languages className="w-2.5 h-2.5 text-primary" />
                                    <span>
                                      {t('Terjemahan ({{lang}})', {
                                        lang: translationEntry.targetLang.toUpperCase(),
                                      })}
                                    </span>
                                  </span>
                                  <span>•</span>
                                  <button
                                    type="button"
                                    onClick={() => onHideTranslation?.(msg.id)}
                                    className="hover:text-foreground hover:underline cursor-pointer"
                                  >
                                    {t('Sembunyikan')}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      ) : null}

                      {/* Discord Interactive Poll Card */}
                      {currentPoll && (
                        <DiscordPollCard
                          messageId={msg.id}
                          channelId={msg.channelId}
                          poll={currentPoll}
                          currentUser={currentUser}
                          onUpdatePoll={(updated) => setCurrentPoll(updated)}
                          t={t}
                        />
                      )}

                      {/* Attachments rendering */}
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="mt-2 space-y-2">
                          {msg.attachments.map((att, attIdx) => {
                            if (att.type === 'poll') return null;
                            if (att.type === 'system_event' && att.systemData) {
                              const sys = att.systemData;
                              if (sys.kind === 'welcome' && sys.replyWelcomeSticker !== false) {
                                return (
                                  <div key={attIdx} className="mt-1.5 flex items-center gap-2">
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant={hasWavedWelcome ? 'secondary' : 'outline'}
                                      disabled={hasWavedWelcome || isSendingWelcomeWave}
                                      onClick={async () => {
                                        if (!currentUser) {
                                          toast.info(t('Silakan login untuk membalas pesan sambutan.'));
                                          return;
                                        }
                                        setIsSendingWelcomeWave(true);
                                        try {
                                          const senderName =
                                            `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() ||
                                            currentUser.name ||
                                            currentUser.email?.split('@')[0] ||
                                            'Anggota';
                                          await colonyApi.sendMessage(msg.channelId, {
                                            content: `Selamat datang, ${sys.targetUserName || 'teman'}! 👋`,
                                            senderId: currentUser.id,
                                            senderName,
                                            senderEmail: currentUser.email,
                                            senderAvatar: currentUser.imageUrl,
                                            replyTo: {
                                              id: msg.id,
                                              senderId: msg.senderId,
                                              senderName: msg.senderName,
                                              content: msg.content,
                                            },
                                          });
                                          setHasWavedWelcome(true);
                                          toast.success(t('Lambaian sambutan terkirim!'));
                                        } catch {
                                          toast.error(t('Gagal mengirim balasan sambutan.'));
                                        } finally {
                                          setIsSendingWelcomeWave(false);
                                        }
                                      }}
                                      className="h-7 px-3 text-[11px] font-semibold gap-1.5 cursor-pointer"
                                    >
                                      <span>👋</span>
                                      <span>
                                        {hasWavedWelcome
                                          ? t('Sudah menyapa!')
                                          : t('Lambaikan Selamat Datang')}
                                      </span>
                                    </Button>
                                  </div>
                                );
                              }
                              if (sys.kind === 'boost') {
                                return (
                                  <div
                                    key={attIdx}
                                    className="mt-1.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-accent-pink/30 bg-accent-pink/10 text-xs text-accent-pink-text font-semibold"
                                  >
                                    <Sparkles className="w-3.5 h-3.5 text-accent-pink-text shrink-0" />
                                    <span>
                                      {t('Colony Boost Level {{tier}} • {{count}} Total Boost', {
                                        tier: Number(sys.boostTier || 0),
                                        count: Number(sys.boostsCount || 1),
                                      })}
                                    </span>
                                  </div>
                                );
                              }
                              if (sys.kind === 'tips' && Array.isArray(sys.tips)) {
                                return (
                                  <div
                                    key={attIdx}
                                    className="mt-2 max-w-md rounded-xl border border-border/80 bg-card/80 p-3 space-y-2"
                                  >
                                    <div className="text-[11px] font-bold uppercase tracking-wider text-primary">
                                      {t('Langkah Awal Colony')}
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                      {sys.tips.map((tip: any, tidx: number) => (
                                        <div
                                          key={tip.id || tidx}
                                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border/60 bg-background/60 text-[11px] text-foreground/90"
                                        >
                                          <Check className="w-3 h-3 text-success-text shrink-0" />
                                          <span className="truncate">{t(tip.label)}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                );
                              }
                              return null;
                            }
                            if (att.type === 'activity' && att.activityData) {
                              const itemAct = att.activityData;
                              const itemActInfo = getAppVisualInfo(itemAct.appId, itemAct.icon || itemAct.name);
                              const gradientClass = itemActInfo.gradient;

                              const currentUserName =
                                `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
                                currentUser?.name ||
                                currentUser?.email?.split('@')[0] ||
                                '';
                              const isActivityCurrentlyActive = Boolean(
                                activeActivityAppId &&
                                (activeActivityAppId === itemAct.appId ||
                                 (activeActivityAppId === 'watch-together' && itemAct.appId === 'youtube') ||
                                 (activeActivityAppId === 'youtube' && itemAct.appId === 'watch-together')) &&
                                (!itemAct.channelId || !activeCallChannelId || itemAct.channelId === activeCallChannelId)
                              );

                              const isAlreadyPlaying = isActivityCurrentlyActive;

  return (
                                <div
                                  key={attIdx}
                                  className={cn(
                                    'my-2 max-w-sm sm:max-w-md rounded-2xl border bg-gradient-to-b shadow-2xl p-4 sm:p-5 relative overflow-hidden select-none',
                                    gradientClass,
                                  )}
                                >
                                  {/* Invitation Header Label */}
                                  <span className="text-[11px] font-bold text-scrim-muted tracking-wider uppercase block mb-3.5">
                                    {t('App Invitation')}
                                  </span>

                                  {/* Main App Info Row */}
                                  <div className="flex items-center gap-3.5 mb-4">
                                    {/* App Icon in White/Brand Rounded Square */}
                                    <div className="w-14 h-14 rounded-2xl bg-scrim-foreground/10 border border-scrim-border flex items-center justify-center shrink-0 shadow-xl overflow-hidden">
                                      <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shadow-xs', itemActInfo.type === 'youtube' ? 'bg-qr-bg p-1' : itemActInfo.bg)}>
                                        {renderAppIcon(itemActInfo.type, 'md')}
                                      </div>
                                    </div>

                                    {/* Title & Playing Status */}
                                    <div className="flex-1 min-w-0">
                                      <h4 className="text-sm sm:text-base font-bold text-scrim-foreground leading-tight truncate">
                                        {itemAct.name}
                                      </h4>
                                      {isActivityCurrentlyActive ? (
                                        <div className="flex items-center gap-1.5 mt-1.5">
                                          <CommunityAvatar
                                            name={itemAct.startedBy || t('Player')}
                                            imageUrl={itemAct.startedByAvatar}
                                            size={16}
                                            className="shrink-0"
                                            showStatus={false}
                                          />
                                          <span className="text-xs text-scrim-foreground/90 font-medium">{t('1 Using')}</span>
                                        </div>
                                      ) : (
                                        <p className="text-xs text-scrim-muted mt-1 truncate font-medium">
                                          {t('App ended. Start a new one?')}
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  {/* Full-width Join/Joined Button */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } });
                                      onJoinActivity?.(itemAct.appId, itemAct.channelId);
                                    }}
                                    className={cn(
                                      'w-full py-2.5 px-4 rounded-xl font-bold text-sm shadow-xl transition-all hover:scale-[1.01] active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2',
                                      isAlreadyPlaying
                                        ? 'bg-scrim-foreground/20 hover:bg-scrim-foreground/25 text-scrim-foreground backdrop-blur-xs'
                                        : 'bg-qr-bg hover:opacity-90 text-qr-fg',
                                    )}
                                  >
                                    <span>{isAlreadyPlaying ? t('Joined') : isActivityCurrentlyActive ? t('Join') : t('Play')}</span>
                                  </button>
                                </div>
                              );
                            }
                            if (att.type === 'template' && att.templateData) {
  return (
                                <Card
                                  key={attIdx}
                                  className="p-3 max-w-md bg-sidebar border-border/80 rounded-lg shadow-xs hover:border-primary/50 transition-colors"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      <div className="p-1.5 rounded-md bg-primary/10 text-primary">
                                        <Layers className="w-4 h-4" />
                                      </div>
                                      <span className="text-xs font-semibold">{att.templateData.name}</span>
                                    </div>
                                    <Badge variant="outline" className="text-[10px] font-mono">
                                      {att.templateData.price || t('Free')}
                                    </Badge>
                                  </div>
                                  <p className="text-[11px] text-muted-foreground mt-1.5 line-clamp-2">
                                    {att.templateData.description}
                                  </p>
                                  <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-border/40">
                                    <span className="text-[10px] text-muted-foreground">
                                      {t('{{count}} Langkah Alur', { count: att.templateData.pieceCount })}
                                    </span>
                                    <Button size="sm" variant="default" className="h-7 text-xs px-2.5" asChild>
                                      <Link to="/templates">
                                        {t('Gunakan Template')}
                                        <ExternalLink className="w-3 h-3 ml-1" />
                                      </Link>
                                    </Button>
                                  </div>
                                </Card>
                              );
                            }
                            if (att.type === 'sticker') {
  return (
                                <div key={attIdx} className="my-1 inline-block select-none group/sticker" title={att.name}>
                                  <img
                                    src={att.url}
                                    alt={att.name}
                                    className="w-36 h-36 object-contain drop-shadow-md hover:scale-105 transition-transform duration-200 cursor-pointer"
                                  />
                                </div>
                              );
                            }
                            if (att.type === 'gif') {
  return (
                                <div key={attIdx} className="my-1.5 max-w-sm rounded-xl overflow-hidden border border-border shadow-lg bg-scrim/60">
                                  <img
                                    src={att.url}
                                    alt={att.name}
                                    className="max-h-72 w-full object-cover rounded-t-xl"
                                  />
                                  <div className="px-2.5 py-1 bg-popover flex items-center justify-between text-[10px] text-muted-foreground">
                                    <span className="font-bold tracking-wider text-primary uppercase">{t('GIF via Klipy')}</span>
                                    <span className="truncate max-w-[200px]">{att.name}</span>
                                  </div>
                                </div>
                              );
                            }
                            if (att.type === 'gift') {
                              const isClaimed = claimedGifts[msg.id] || att.giftData?.claimed;
                              const isRoyalGift = att.giftData?.tier === 'royal';
                              const isNectarGift = att.giftData?.tier === 'nectar' || att.giftData?.tier === 'nitro' || !att.giftData?.tier;
  return (
                                <div key={attIdx} className={cn(
                                  "my-2 max-w-sm rounded-2xl shadow-2xl p-4 relative overflow-hidden border",
                                  isRoyalGift
                                    ? "border-tier-royal/50 bg-gradient-to-b from-tier-royal/20 via-card to-popover"
                                    : "border-primary/40 bg-gradient-to-b from-card to-popover"
                                )}>
                                  <div className="flex items-center gap-3">
                                    <div className={cn(
                                      "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg text-2xl shrink-0",
                                      isRoyalGift
                                        ? "bg-gradient-to-tr from-tier-royal to-tier-pollen text-tier-royal-foreground font-black"
                                        : "bg-gradient-to-tr from-tier-nectar to-tier-nectar-end text-tier-nectar-foreground"
                                    )}>
                                      {isRoyalGift ? '👑' : '🎁'}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <span className={cn(
                                        "text-[10px] font-black tracking-wider uppercase block",
                                        isRoyalGift ? "text-tier-royal-text" : "text-tier-nectar-text"
                                      )}>
                                        {t(isRoyalGift ? 'ROYAL ENTERPRISE GIFT!' : 'A WILD GIFT APPEARS!')}
                                      </span>
                                      <h4 className="text-xs font-black text-foreground italic tracking-wide">
                                        {att.name || (isRoyalGift ? t('Anticeil Royal Enterprise Gift') : t('Anticeil Nectar Gift'))}
                                      </h4>
                                      <p className="text-[10px] text-muted-foreground truncate">
                                        {att.giftData?.price ||
                                          formatPlanIdr(
                                            getPaidPlanById(
                                              isRoyalGift ? 'royal' : isNectarGift ? 'nectar' : 'pollen',
                                            ).monthlyPriceIdr,
                                          )}{' '}
                                        • {t('Hadiah Komunitas')}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between">
                                    {isClaimed ? (
                                      <span className="text-[11px] text-success-text font-bold flex items-center gap-1">
                                        <Check className="w-3.5 h-3.5" /> {t('Telah Diklaim')}
                                      </span>
                                    ) : (
                                      <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" /> {t('Siap diklaim')}
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      disabled={isClaimed}
                                      onClick={async () => {
                                        setClaimedGifts((prev) => ({ ...prev, [msg.id]: true }));
                                        confetti({ particleCount: 90, spread: 70, origin: { y: 0.7 } });
                                        toast.success(`🎉 ${t('Hadiah berhasil diklaim ke akun Anda!')}`);
                                        await colonyApi.claimGift(msg.id, currentUser?.firstName || currentUser?.name || 'User');
                                      }}
                                      className={cn(
                                        "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer",
                                        isClaimed
                                          ? "bg-muted text-muted-foreground cursor-not-allowed"
                                          : isRoyalGift
                                          ? "bg-gradient-to-r from-tier-royal to-tier-pollen hover:opacity-95 text-tier-royal-foreground font-black"
                                          : "bg-success-solid hover:bg-success-solid/90 text-success-foreground"
                                      )}
                                    >
                                      {isClaimed ? t('Diklaim') : t('Klaim Hadiah')}
                                    </button>
                                  </div>
                                </div>
                              );
                            }
                            const decision = isOwnMessage
                              ? { sensitivity: null, action: 'show' as const }
                              : resolveMediaFilterDecision({
                                  attachment: att,
                                  message: msg,
                                  isDm: isDmMsg,
                                  isFriendSender,
                                  isColonyAgeRestricted: Boolean(activeColony?.ageRestricted),
                                  perms,
                                  safeDirectMessaging: privacy.safeDirectMessaging,
                                });
  return (
                              <ChatAttachmentMedia
                                key={attIdx}
                                att={att}
                                t={t}
                                filterDecision={decision}
                              />
                            );
                          })}
                    </div>
                  )}

                  {/* Reactions & Super Reactions Row */}
                  {((msg.reactions && Object.keys(msg.reactions).length > 0) ||
                    (msg.superReactions && Object.keys(msg.superReactions).length > 0)) && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {Object.entries(msg.superReactions || {}).map(([emoji, userIds]) => {
                        const isReacted = userIds.includes(currentUser?.id || 'me');
                        return (
                          <button
                            key={`super-${emoji}`}
                            onClick={() => onToggleReaction(msg.id, emoji, { isSuper: true })}
                            title={t('Super Reaction')}
                            className={cn(
                              'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs border transition-all cursor-pointer shadow-xs',
                              isReacted
                                ? 'bg-gradient-to-r from-amber-500/25 via-primary/25 to-fuchsia-500/25 border-primary text-foreground font-bold ring-1 ring-primary/40 animate-pulse'
                                : 'bg-gradient-to-r from-amber-500/10 to-primary/10 border-primary/40 text-foreground/90 hover:from-amber-500/20 hover:to-primary/20',
                            )}
                          >
                            <span className="text-[10px]">⚡</span>
                            <span>{emoji}</span>
                            <span className="text-[11px] font-bold">{userIds.length}</span>
                          </button>
                        );
                      })}
                      {Object.entries(msg.reactions || {}).map(([emoji, userIds]) => {
                        const isReacted = userIds.includes(currentUser?.id || 'me');
                        return (
                          <button
                            key={emoji}
                            onClick={() => onToggleReaction(msg.id, emoji)}
                            className={cn(
                              'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs border transition-colors cursor-pointer',
                              isReacted
                                ? 'bg-primary/15 border-primary/40 text-primary font-medium'
                                : 'bg-muted/50 border-border/50 text-muted-foreground hover:bg-muted',
                            )}
                          >
                            <span>{emoji}</span>
                            <span className="text-[11px] font-semibold">{userIds.length}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Discord Hover Action Bar */}
                  <div
                    className={cn(
                      'absolute right-3 -top-3.5 items-center bg-background border border-border/80 shadow-md rounded-md p-0.5 gap-0.5 z-10',
                      isDeleteMenuOpen ? 'flex' : 'hidden group-hover:flex',
                    )}
                  >
                    <button
                      onClick={() => onToggleReaction(msg.id, '🔥', { isSuper: true })}
                      className="px-1.5 py-1 hover:bg-primary/15 text-primary rounded text-xs font-bold transition-colors cursor-pointer"
                      title={t('Super Reaction (Pollen+)')}
                    >
                      ⚡🔥
                    </button>
                    <button
                      onClick={() => onToggleReaction(msg.id, '👍')}
                      className="p-1 hover:bg-muted rounded text-xs transition-colors"
                      title={t('Like')}
                    >
                      👍
                    </button>
                  <button
                    onClick={() => onToggleReaction(msg.id, '❤️')}
                    className="p-1 hover:bg-muted rounded text-xs transition-colors"
                    title={t('Love')}
                  >
                    ❤️
                  </button>
                  <button
                    onClick={() => onToggleReaction(msg.id, '🔥')}
                    className="p-1 hover:bg-muted rounded text-xs transition-colors"
                    title={t('Fire')}
                  >
                    🔥
                  </button>
                  <button
                    onClick={() => onToggleReaction(msg.id, '🎉')}
                    className="p-1 hover:bg-muted rounded text-xs transition-colors"
                    title={t('Party')}
                  >
                    🎉
                  </button>

                  <Separator orientation="vertical" className="h-4 mx-0.5" />

                  {/* Reply to Message Button */}
                  {onReply && (
                    <button
                      onClick={() => onReply(msg)}
                      className="p-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors"
                      title={t('Balas Pesan (Reply)')}
                    >
                      <Reply className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {/* Edit Own Message Button */}
                  {isOwnMessage && onEditMessage && !currentPoll && !activityAtt && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditDraft(msg.content);
                        setIsEditing(true);
                      }}
                      className="p-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors cursor-pointer"
                      title={t('Edit Pesan')}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {/* Pin/Unpin Message Button */}
                  <button
                    onClick={() => onTogglePin(msg.id)}
                    className={cn(
                      "p-1 rounded text-xs transition-colors",
                      msg.isPinned
                        ? "text-primary bg-primary/10 hover:bg-primary/20"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                    title={msg.isPinned ? t('Lepas Sematan (Unpin)') : t('Sematkan Pesan (Pin)')}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>

                  {/* Translate Message Button */}
                  {onTranslateMessage && msg.content && !isTriviallyUntranslatableText(msg.content) && (
                    <button
                      type="button"
                      disabled={isTranslating}
                      onClick={() => onTranslateMessage(msg)}
                      className={cn(
                        'p-1 rounded transition-colors cursor-pointer',
                        translationEntry?.visible
                          ? 'text-primary bg-primary/10 hover:bg-primary/20'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                      )}
                      title={
                        translationEntry?.visible
                          ? t('Sembunyikan Terjemahan')
                          : t('Lihat Terjemahan')
                      }
                    >
                      <Languages className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {/* Start Thread from Message */}
                  <button
                    onClick={() =>
                      onStartThread(
                        t('Diskusi: {{preview}}', { preview: msg.content.slice(0, 30) }),
                        msg.content,
                      )
                    }
                    className="p-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors"
                    title={t('Mulai Thread Baru')}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                  </button>

                  {!isOwnMessage && msg.senderRole !== 'system' && (
                    <button
                      type="button"
                      onClick={() => {
                        setReportReason(t('Spam atau penipuan / phishing'));
                        setIsReportDialogOpen(true);
                      }}
                      className="p-1 hover:bg-warning/10 text-muted-foreground hover:text-warning-text rounded transition-colors cursor-pointer"
                      title={t('Laporkan Pesan')}
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <Separator orientation="vertical" className="h-4 mx-0.5" />

                  {/* Delete Message menu (Hapus untuk saya / Hapus untuk semua orang) */}
                  <DropdownMenu open={isDeleteMenuOpen} onOpenChange={setIsDeleteMenuOpen}>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="p-1 hover:bg-destructive/10 text-muted-foreground hover:text-destructive-text rounded transition-colors cursor-pointer"
                        title={t('Hapus Pesan')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem
                        onClick={() => onDeleteMessage(msg.id, 'me')}
                        className="gap-2 text-xs cursor-pointer"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>{t('Hapus untuk saya')}</span>
                      </DropdownMenuItem>
                      {(isOwnMessage ||
                        currentUser?.role === 'owner' ||
                        currentUser?.role === 'admin') && (
                        <DropdownMenuItem
                          onClick={() => onDeleteMessage(msg.id, 'everyone')}
                          className="gap-2 text-xs text-destructive-text focus:text-destructive-text focus:bg-destructive/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t('Hapus untuk semua orang')}</span>
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              <Dialog open={isReportDialogOpen} onOpenChange={setIsReportDialogOpen}>
                <DialogContent size="sm" className="bg-background border-border text-foreground">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-base font-bold text-warning-text">
                      <Flag className="w-4 h-4" />
                      <span>{t('Laporkan Pesan')}</span>
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">
                      {t('Laporan Anda akan dikirim ke moderator colony untuk ditinjau.')}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3 py-1">
                    <textarea
                      rows={3}
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      placeholder={t('Jelaskan alasan pelanggaran...')}
                      className="w-full rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                  <DialogFooter className="gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setIsReportDialogOpen(false)}>
                      {t('Batal')}
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={isSubmittingReport || !reportReason.trim()}
                      onClick={async () => {
                        setIsSubmittingReport(true);
                        try {
                          await colonyApi.reportMessage(msg.id, {
                            reason: reportReason.trim(),
                            channelId: msg.channelId,
                            colonyId: activeColony?.id,
                            content: msg.content,
                            senderId: msg.senderId,
                            senderName: msg.senderName,
                          });
                          setIsReportDialogOpen(false);
                          toast.success(t('Laporan pesan dikirim ke moderator. 🛡️'));
                        } catch (err: any) {
                          toast.error(err?.message || t('Gagal mengirim laporan pesan.'));
                        } finally {
                          setIsSubmittingReport(false);
                        }
                      }}
                    >
                      {isSubmittingReport ? t('Mengirim...') : t('Kirim Laporan')}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
  );
}
