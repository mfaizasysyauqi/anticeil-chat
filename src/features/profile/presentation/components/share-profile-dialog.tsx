import { useState, useEffect, useMemo } from 'react';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { EmptyState } from '@/shared/ui/empty';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Search, Send, Check, Hash, Smile, Paperclip, Loader2, Users } from 'lucide-react';
import { cn, formatUsername } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { messagesApi } from '@/features/chat/data/datasources/messages-api';
import { friendsApi } from '@/features/friends/data/datasources/friends-api';
import { loadStoredChannels, loadStoredDmChannels, loadStoredColonies } from '@/features/chat/data/chat-defaults';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import type { FriendMember } from '@/features/friends/domain/entities/index';

export interface ShareDestinationItem {
  id: string; // channelId
  name: string;
  subtitle: string;
  type: 'channel' | 'dm';
  avatar?: string | null;
  colonyName?: string;
}

export interface ShareProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profileUser: {
    id?: string;
    name: string;
    username?: string | null;
    avatar?: string | null;
  };
}

export function ShareProfileDialog({
  open,
  onOpenChange,
  profileUser,
}: ShareProfileDialogProps) {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [optionalMessage, setOptionalMessage] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isSending, setIsSending] = useState(false);
  const [destinations, setDestinations] = useState<ShareDestinationItem[]>([]);

  useEffect(() => {
    if (!open) {
      setSelectedIds(new Set());
      setOptionalMessage('');
      setSearchQuery('');
      return;
    }

    const loadDestinations = async () => {
      const items: ShareDestinationItem[] = [];
      const colonies = loadStoredColonies();
      const coloniesMap = new Map<string, Colony>();
      colonies.forEach((c) => coloniesMap.set(c.id, c));

      // 1. Text channels from colonies
      const channels = loadStoredChannels();
      channels
        .filter((ch) => ch.type === 'text' || !ch.type)
        .forEach((ch) => {
          const col = ch.colonyId ? coloniesMap.get(ch.colonyId) : null;
          items.push({
            id: ch.id,
            name: ch.name,
            subtitle: col ? col.name : t('Saluran Obrolan'),
            type: 'channel',
            colonyName: col?.name,
          });
        });

      // 2. DM Channels and Friends
      const dmChannels = loadStoredDmChannels();
      dmChannels.forEach((dm) => {
        items.push({
          id: dm.id,
          name: dm.name,
          subtitle: formatUsername((dm as any).username || dm.name.toLowerCase().replace(/\s+/g, '_')),
          type: 'dm',
          avatar: dm.dmIcon || (dm as any).avatar || null,
        });
      });

      // 3. Additional Friends list if not in DM yet
      try {
        const liveFriends = await friendsApi.getFriends();
        if (Array.isArray(liveFriends)) {
          liveFriends.forEach((f: FriendMember) => {
            const alreadyInDm = items.some(
              (it) => it.id === f.id || it.name.toLowerCase() === f.name.toLowerCase()
            );
            if (!alreadyInDm) {
              items.push({
                id: f.id,
                name: f.name,
                subtitle: formatUsername(f.username || f.email?.split('@')[0]) || t('Teman'),
                type: 'dm',
                avatar: f.avatar || null,
              });
            }
          });
        }
      } catch {}

      setDestinations(items);
    };

    loadDestinations();
  }, [open, t]);

  const filteredDestinations = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return destinations;
    return destinations.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.subtitle.toLowerCase().includes(q) ||
        (d.colonyName && d.colonyName.toLowerCase().includes(q))
    );
  }, [destinations, searchQuery]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSend = async () => {
    if (selectedIds.size === 0 || isSending) return;
    setIsSending(true);

    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://dev-chat.anticeil.com';
      const profileLink = `${origin}/users/${profileUser.id || 'me'}`;
      const headerText = `🔗 **Profil ${profileUser.name}**${profileUser.username ? ` (${formatUsername(profileUser.username)})` : ''}`;
      const finalContent = optionalMessage.trim()
        ? `${optionalMessage.trim()}\n\n${headerText}\n${profileLink}`
        : `${headerText}\n${profileLink}`;

      const targetChannelIds = Array.from(selectedIds);

      // Fullstack message sending to each selected destination
      const sendPromises = targetChannelIds.map((channelId) =>
        messagesApi.sendMessage(channelId, {
          content: finalContent,
          senderName: profileUser.name,
          senderAvatar: profileUser.avatar,
        })
      );

      const results = await Promise.allSettled(sendPromises);
      const failedCount = results.filter((r) => r.status === 'rejected').length;
      const sentCount = targetChannelIds.length - failedCount;

      // Trigger chat update event
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('anticeil_chat_messages_changed'));
      }

      if (sentCount > 0) {
        toast.success(
          t('Profil berhasil dibagikan ke {{count}} percakapan! 🎉', {
            count: sentCount,
          })
        );
      }
      if (failedCount > 0) {
        toast.error(t('Gagal membagikan profil'));
        if (sentCount === 0) return;
      }
      onOpenChange(false);
    } catch (err) {
      console.error('Failed to share profile', err);
      toast.error(t('Gagal membagikan profil'));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <MediumDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('Bagikan Profil')}
      description={t('Pilih ke mana Anda ingin membagikan pesan ini.')}
      className="z-[120]"
      bodyClassName="p-0 sm:p-0 space-y-0 flex flex-col"
      footer={
        <div className="w-full flex items-center gap-2">
          <div className="relative flex-1">
            <Input
              value={optionalMessage}
              onChange={(e) => setOptionalMessage(e.target.value)}
              placeholder={t('Tambahkan pesan opsional...')}
              className="h-8 pr-16 text-xs bg-muted/40 border-border focus-visible:ring-1 focus-visible:ring-primary rounded-md text-foreground placeholder:text-muted-foreground"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 text-muted-foreground">
              <button
                type="button"
                onClick={() => setOptionalMessage((prev) => `${prev} ✨`)}
                className="p-1 hover:text-foreground cursor-pointer rounded transition-colors"
                title={t('Tambahkan emoji')}
              >
                <Smile className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const url = typeof window !== 'undefined' ? `${window.location.origin}/users/${profileUser.id || 'me'}` : '';
                  setOptionalMessage((prev) => `${prev} ${url}`.trim());
                }}
                className="p-1 hover:text-foreground cursor-pointer rounded transition-colors"
                title={t('Sematkan tautan profil')}
              >
                <Paperclip className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            disabled={selectedIds.size === 0 || isSending}
            onClick={handleSend}
            className="h-8 px-4 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground rounded-md cursor-pointer shadow-xs flex items-center gap-1.5 shrink-0"
          >
            {isSending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <>
                <span>{t('Kirim')}</span>
                <Send className="w-3.5 h-3.5" />
              </>
            )}
          </Button>
        </div>
      }
    >
      {/* Search Bar */}
      <div className="px-4 py-2.5 border-b border-border bg-muted/20 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Cari')}
            className="h-8 pl-8 text-xs bg-muted/40 border-border focus-visible:ring-1 focus-visible:ring-primary rounded-md text-foreground placeholder:text-muted-foreground"
          />
        </div>
      </div>

      {/* Scrollable Destination List */}
      <div className="max-h-[300px] min-h-[180px] overflow-y-auto custom-scrollbar p-2 space-y-1">
        {filteredDestinations.length === 0 ? (
          <EmptyState
            compact
            icon={<Users className="w-6 h-6 stroke-[1.8] text-primary/80" />}
            title={t('Tidak ada saluran atau obrolan ditemukan.')}
          />
        ) : (
          filteredDestinations.map((dest) => {
            const isSelected = selectedIds.has(dest.id);
            return (
              <div
                key={dest.id}
                onClick={() => toggleSelect(dest.id)}
                className={cn(
                  'flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors select-none group',
                  isSelected ? 'bg-primary/15' : 'hover:bg-muted/60'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {dest.type === 'channel' ? (
                    <div className="size-8 rounded-lg bg-muted/60 border border-border flex items-center justify-center shrink-0 text-muted-foreground">
                      <Hash className="w-4 h-4" />
                    </div>
                  ) : (
                    <div className="size-8 rounded-full bg-muted border border-border flex items-center justify-center shrink-0 overflow-hidden font-bold text-xs text-foreground">
                      {dest.avatar ? (
                        <img
                          src={dest.avatar}
                          alt={dest.name}
                          className="size-full object-cover"
                        />
                      ) : (
                        (dest.name || 'U').slice(0, 2).toUpperCase()
                      )}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground truncate">
                      {dest.name}
                    </div>
                    <div className="text-2xs text-muted-foreground truncate">
                      {dest.subtitle}
                    </div>
                  </div>
                </div>

                {/* Square Checkbox */}
                <div
                  className={cn(
                    'size-5 rounded-md border flex items-center justify-center shrink-0 transition-colors',
                    isSelected
                      ? 'bg-primary border-primary text-primary-foreground shadow-xs'
                      : 'border-border bg-background/60 group-hover:border-foreground/40'
                  )}
                >
                  {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>
              </div>
            );
          })
        )}
      </div>
    </MediumDialog>
  );
}
