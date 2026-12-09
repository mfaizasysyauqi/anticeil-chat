import React, { useState, useMemo } from 'react';
import {
  MessageSquare,
  Server,
  Volume2,
  Hash,
  Play,
  Search,
  Check,
  Users,
  Compass,
  Sparkles,
  Laptop,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useTranslation } from '@/core/i18n';
import { cn, formatUsername } from '@/lib/utils';
import type { VoiceAppDefinition } from '@/features/voice/data/voice-activities';
import { resolveValidAppIcon } from './activity-card';
import type { ColonyChannel, Colony, ColonyMember } from '@/chat/chat-types';
import { colonyApi } from '@/chat/chat-api';

export interface ActivityDestinationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  app: VoiceAppDefinition | null;
  colonies: Colony[];
  channels: ColonyChannel[];
  members?: ColonyMember[];
  onLaunchStandalone?: (app: VoiceAppDefinition) => void;
  onConfirmLaunch: (options: {
    targetType: 'dm' | 'server';
    colonyId?: string;
    channelId: string;
    targetName: string;
    appId: string;
    member?: ColonyMember;
  }) => void;
}

export function ActivityDestinationDialog({
  open,
  onOpenChange,
  app,
  colonies,
  channels,
  members = [],
  onLaunchStandalone,
  onConfirmLaunch,
}: ActivityDestinationDialogProps) {
  const { t } = useTranslation();
  const isVoiceOnly = Boolean(app?.voiceOnly);
  const [targetType, setTargetType] = useState<'server' | 'dm'>('server');
  const [searchQuery, setSearchQuery] = useState('');

  React.useEffect(() => {
    if (isVoiceOnly && targetType !== 'server') {
      setTargetType('server');
    }
  }, [isVoiceOnly, targetType]);

  // Server & Channel Selection
  const availableServers = useMemo(() => {
    return colonies.filter((h) => h.id !== 'anticeil');
  }, [colonies]);

  const [selectedColonyId, setSelectedColonyId] = useState<string>(() => {
    return availableServers[0]?.id || '';
  });

  // Update selectedColonyId if none selected
  React.useEffect(() => {
    if (!selectedColonyId && availableServers.length > 0) {
      setSelectedColonyId(availableServers[0].id);
    }
  }, [selectedColonyId, availableServers]);

  const selectedColony = useMemo(() => {
    return availableServers.find((h) => h.id === selectedColonyId) || availableServers[0];
  }, [availableServers, selectedColonyId]);

  const [extraChannels, setExtraChannels] = useState<ColonyChannel[]>([]);

  React.useEffect(() => {
    if (!selectedColonyId || selectedColonyId === 'anticeil') return;
    const existing = channels.filter((c) => (c.colonyId || 'anticeil') === selectedColonyId);
    if (existing.length === 0) {
      colonyApi.getChannels(selectedColonyId).then((res) => {
        if (Array.isArray(res) && res.length > 0) {
          setExtraChannels((prev) => {
            const others = prev.filter((c) => (c.colonyId || 'anticeil') !== selectedColonyId);
            return [...others, ...res];
          });
        }
      }).catch(() => {});
    }
  }, [selectedColonyId, channels]);

  const allAvailableChannels = useMemo(() => {
    return [...channels, ...extraChannels];
  }, [channels, extraChannels]);

  // Channels for the selected server
  const serverChannels = useMemo(() => {
    if (!selectedColonyId) return [];
    return allAvailableChannels.filter((c) => (c.colonyId || 'anticeil') === selectedColonyId && !c.isDirectMessage);
  }, [allAvailableChannels, selectedColonyId]);

  const voiceChannels = useMemo(() => {
    return serverChannels.filter((c) => c.type === 'voice');
  }, [serverChannels]);

  const textChannels = useMemo(() => {
    return serverChannels.filter((c) => c.type === 'text' || !c.type);
  }, [serverChannels]);

  const [selectedChannelId, setSelectedChannelId] = useState<string>('');

  // Default selected channel: prefer voice channel when voiceOnly, otherwise first text channel
  React.useEffect(() => {
    if (isVoiceOnly) {
      setSelectedChannelId(voiceChannels[0]?.id || '');
      return;
    }
    if (textChannels.length > 0) {
      setSelectedChannelId(textChannels[0].id);
    } else if (serverChannels.length > 0) {
      setSelectedChannelId(serverChannels[0].id);
    } else {
      setSelectedChannelId('');
    }
  }, [isVoiceOnly, selectedColonyId, textChannels, voiceChannels, serverChannels]);

  // DM / Friends Selection
  const availableDMs = useMemo(() => {
    return channels.filter((c) => c.category === 'DIRECT MESSAGES' || c.isDirectMessage);
  }, [channels]);

  const [selectedDMId, setSelectedDMId] = useState<string>(() => {
    return availableDMs[0]?.id || '';
  });

  const [selectedMember, setSelectedMember] = useState<ColonyMember | null>(null);

  // Filtered members / DMs for search
  const filteredMembers = useMemo(() => {
    if (!searchQuery.trim()) return members.slice(0, 20);
    const q = searchQuery.toLowerCase();
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.username?.toLowerCase().includes(q) ||
        m.email?.toLowerCase().includes(q)
    );
  }, [members, searchQuery]);

  if (!app) return null;

  const handleLaunch = () => {
    if (targetType === 'server' || isVoiceOnly) {
      const ch = isVoiceOnly
        ? voiceChannels.find((c) => c.id === selectedChannelId) || voiceChannels[0]
        : serverChannels.find((c) => c.id === selectedChannelId) || textChannels[0] || voiceChannels[0] || serverChannels[0];
      if (!ch) return;
      onConfirmLaunch({
        targetType: 'server',
        colonyId: selectedColonyId,
        channelId: ch.id,
        targetName: `${selectedColony?.name || 'Server'} - #${ch.name}`,
        appId: app.id,
      });
    } else {
      // DM launch
      if (selectedMember) {
        onConfirmLaunch({
          targetType: 'dm',
          channelId: `dm-${selectedMember.id}`,
          targetName: selectedMember.name,
          appId: app.id,
          member: selectedMember,
        });
      } else {
        const dm = availableDMs.find((c) => c.id === selectedDMId) || availableDMs[0];
        if (!dm) return;
        onConfirmLaunch({
          targetType: 'dm',
          channelId: dm.id,
          targetName: dm.name,
          appId: app.id,
        });
      }
    }
    onOpenChange(false);
  };

  const AppIcon = resolveValidAppIcon(app);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="p-0 overflow-hidden border border-border bg-background shadow-2xl">
        {/* ── App Header Banner ─────────────────────────────────── */}
        <div
          className={cn(
            'p-4 sm:p-5 relative flex items-center justify-between bg-gradient-to-r select-none border-b border-border/40',
            app.bannerGradient || 'from-accent-indigo via-primary to-accent-purple'
          )}
        >
          <div className="flex items-center gap-3 z-10">
            <div
              className={cn(
                'size-11 rounded-xl flex items-center justify-center shadow-md',
                app.iconBg || 'bg-primary',
                app.iconColor || 'text-scrim-foreground'
              )}
            >
              <AppIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-scrim-muted uppercase tracking-wider">
                  {app.developer}
                </span>
              </div>
              <h3 className="text-base font-black text-scrim-foreground leading-tight">
                {app.title}
              </h3>
            </div>
          </div>
        </div>

        {/* ── Destination Type Switcher (Pesan Langsung vs Server) ─ */}
        <div className="p-4 sm:p-5 space-y-4">
          {/* ── Target Type Switcher ───────────────────────────────── */}
          {!isVoiceOnly ? (
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                {t('Pilih Tempat Peluncuran')}
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-muted/50 rounded-xl border border-border/60">
                <button
                  type="button"
                  onClick={() => setTargetType('server')}
                  className={cn(
                    'flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer',
                    targetType === 'server'
                      ? 'bg-background text-foreground shadow-xs border border-border'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Server className="w-4 h-4" />
                  <span>{t('Ke Colony')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTargetType('dm')}
                  className={cn(
                    'flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer',
                    targetType === 'dm'
                      ? 'bg-background text-foreground shadow-xs border border-border'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>{t('Pesan Langsung')}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-primary/10 border border-primary/20 text-xs text-primary font-medium">
              <Volume2 className="w-4 h-4 shrink-0" />
              <span>
                {app.supportsStandalone
                  ? t('Pilih Voice Channel untuk membuka bersama panggilan, atau klik Buka Standalone tanpa channel.')
                  : t('Aplikasi ini hanya dapat dijalankan di Saluran Suara (Voice Channel).')}
              </span>
            </div>
          )}

          {/* ── SERVER MODE ────────────────────────────────────────── */}
          {targetType === 'server' && (
            <div className="space-y-3.5">
              {availableServers.length === 0 ? (
                <div className="p-4 rounded-xl bg-muted/40 border border-dashed border-border text-center text-xs text-muted-foreground">
                  {t('Belum ada server yang Anda ikuti. Buat atau gabung ke server terlebih dahulu.')}
                </div>
              ) : (
                <>
                  {/* Step 1: Choose Server */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-muted-foreground flex items-center justify-between">
                      <span>{t('1. Pilih Colony')}</span>
                      <span className="text-[10px] font-mono text-muted-foreground/70">
                        {t('{{count}} Server', { count: availableServers.length })}
                      </span>
                    </label>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-32 overflow-y-auto custom-scrollbar p-0.5">
                      {availableServers.map((hub) => {
                        const isSelected = selectedColonyId === hub.id;
                        return (
                          <div
                            key={hub.id}
                            onClick={() => setSelectedColonyId(hub.id)}
                            className={cn(
                              'flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-all text-left select-none',
                              isSelected
                                ? 'bg-primary/10 border-primary text-foreground ring-1 ring-primary/40'
                                : 'bg-muted/30 border-border/50 hover:bg-muted/70 text-muted-foreground'
                            )}
                          >
                            <div className="size-6 rounded-md bg-secondary border border-border flex items-center justify-center text-[11px] font-bold text-foreground shrink-0">
                              {hub.iconUrl ? (
                                <img src={hub.iconUrl} alt={hub.name} className="w-full h-full rounded-md object-cover" />
                              ) : (
                                (hub.initials || (hub.name || 'C').slice(0, 2)).toUpperCase()
                              )}
                            </div>
                            <span className="text-xs font-semibold truncate leading-tight flex-1">
                              {hub.name}
                            </span>
                            {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 2: Choose Channel in Selected Server */}
                  <div className="space-y-1.5 pt-1 border-t border-border/50">
                    <label className="text-[11px] font-semibold text-muted-foreground flex items-center justify-between">
                      <span>{t('2. Pilih Saluran di {{colony}}', { colony: selectedColony?.name || '' })}</span>
                      <span className="text-[10px] text-primary font-semibold">
                        {t('Disarankan: Saluran Suara')}
                      </span>
                    </label>

                    <div className="space-y-1 max-h-36 overflow-y-auto custom-scrollbar">
                      {/* Voice channels first */}
                      {voiceChannels.map((ch) => {
                        const isSelected = selectedChannelId === ch.id;
                        return (
                          <div
                            key={ch.id}
                            onClick={() => setSelectedChannelId(ch.id)}
                            className={cn(
                              'flex items-center justify-between px-3 py-2 rounded-lg border cursor-pointer transition-all select-none',
                              isSelected
                                ? 'bg-primary/10 border-primary text-foreground ring-1 ring-primary/30'
                                : 'bg-muted/20 border-border/40 hover:bg-muted/60 text-muted-foreground'
                            )}
                          >
                            <div className="flex items-center gap-2 truncate">
                              <Volume2 className="w-4 h-4 text-primary shrink-0" />
                              <span className="text-xs font-semibold truncate text-foreground">
                                {ch.name}
                              </span>
                              <Badge variant="outline" className="text-[9px] px-1.5 py-0 bg-primary/10 text-primary border-primary/30">
                                {t('Voice')}
                              </Badge>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-primary shrink-0" />}
                          </div>
                        );
                      })}

                      {/* Text channels (hidden for voiceOnly apps) */}
                      {!isVoiceOnly && textChannels.map((ch) => {
                        const isSelected = selectedChannelId === ch.id;
                        return (
                          <div
                            key={ch.id}
                            onClick={() => setSelectedChannelId(ch.id)}
                            className={cn(
                              'flex items-center justify-between px-3 py-2 rounded-lg border cursor-pointer transition-all select-none',
                              isSelected
                                ? 'bg-primary/10 border-primary text-foreground ring-1 ring-primary/40'
                                : 'bg-muted/20 border-border/40 hover:bg-muted/60 text-muted-foreground'
                            )}
                          >
                            <div className="flex items-center gap-2 truncate">
                              <Hash className="w-4 h-4 text-muted-foreground shrink-0" />
                              <span className="text-xs font-medium truncate text-foreground">
                                {ch.name}
                              </span>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-primary shrink-0" />}
                          </div>
                        );
                      })}

                      {(isVoiceOnly ? voiceChannels.length === 0 : serverChannels.length === 0) && (
                        <div className="p-3 text-center text-xs text-muted-foreground italic">
                          {isVoiceOnly
                            ? t('Tidak ada saluran suara (Voice Channel) di colony ini.')
                            : t('Tidak ada channel ditemukan di colony ini.')}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ── DIRECT MESSAGE MODE ─────────────────────────────────── */}
          {targetType === 'dm' && (
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('Cari teman atau percakapan langsung...')}
                  className="h-8 pl-8 text-xs bg-muted/40"
                />
              </div>

              <div className="space-y-1 max-h-48 overflow-y-auto custom-scrollbar">
                {filteredMembers.length > 0 ? (
                  filteredMembers.map((member) => {
                    const isSelected = selectedMember?.id === member.id || selectedDMId === `dm-${member.id}`;
                    return (
                      <div
                        key={member.id}
                        onClick={() => {
                          setSelectedMember(member);
                          setSelectedDMId(`dm-${member.id}`);
                        }}
                        className={cn(
                          'flex items-center justify-between p-2 rounded-lg border cursor-pointer transition-all select-none',
                          isSelected
                            ? 'bg-primary/10 border-primary text-foreground ring-1 ring-primary/40'
                            : 'bg-muted/20 border-border/40 hover:bg-muted/60 text-muted-foreground'
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar className="w-7 h-7 shrink-0">
                            <AvatarImage src={member.avatar || undefined} />
                            <AvatarFallback className="text-[10px] font-bold bg-secondary text-secondary-foreground">
                              {(member.name || 'U').slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="truncate">
                            <span className="text-xs font-semibold text-foreground block truncate">
                              {member.name}
                            </span>
                            <span className="text-[10px] text-muted-foreground block truncate">
                              {member.username ? formatUsername(member.username) : member.email || t('Teman Anticeil')}
                            </span>
                          </div>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-primary shrink-0" />}
                      </div>
                    );
                  })
                ) : (
                  <div className="p-4 text-center text-xs text-muted-foreground italic">
                    {t('Tidak ada teman yang cocok dengan pencarian.')}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Action Buttons ──────────────────────────────────────── */}
          <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2">
            {onLaunchStandalone && (!isVoiceOnly || app.supportsStandalone) ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  onLaunchStandalone(app);
                }}
                className="text-xs h-8 font-medium gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground"
                title={t('Buka mandiri tanpa masuk ke saluran')}
              >
                <Laptop className="w-3.5 h-3.5 text-primary" />
                <span>{t('Buka Standalone')}</span>
              </Button>
            ) : <div />}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onOpenChange(false)}
                className="text-xs h-8 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {t('Batal')}
              </Button>

              <Button
                type="button"
                size="sm"
                variant="default"
                disabled={isVoiceOnly && voiceChannels.length === 0}
                onClick={handleLaunch}
                className="text-xs h-8 px-4 font-bold gap-1.5 cursor-pointer shadow-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{t('Luncurkan ke Saluran')}</span>
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
