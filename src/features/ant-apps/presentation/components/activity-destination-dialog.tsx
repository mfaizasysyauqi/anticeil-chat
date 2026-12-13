import React, { useState, useMemo } from 'react';
import { MessageSquare, Server, Volume2, Play, Laptop } from 'lucide-react';
import { Dialog, DialogContent } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';
import type { ColonyChannel, Colony, ColonyMember } from '@/core/types';

import { channelsApi as channelApi } from '@/shared/api/channels/channels-api';
import { ActivityDestinationAppHeader } from '@/features/ant-apps/presentation/components/activity-destination-app-header';
import { ActivityDestinationServerPicker } from '@/features/ant-apps/presentation/components/activity-destination-server-picker';
import { ActivityDestinationDmPicker } from '@/features/ant-apps/presentation/components/activity-destination-dm-picker';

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

  const availableServers = useMemo(() => {
    return colonies.filter((h) => h.id !== 'anticeil');
  }, [colonies]);

  const [selectedColonyId, setSelectedColonyId] = useState<string>(() => {
    return availableServers[0]?.id || '';
  });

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
      channelApi.getChannels(selectedColonyId).then((res) => {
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

  const availableDMs = useMemo(() => {
    return channels.filter((c) => c.category === 'DIRECT MESSAGES' || c.isDirectMessage);
  }, [channels]);

  const [selectedDMId, setSelectedDMId] = useState<string>(() => {
    return availableDMs[0]?.id || '';
  });

  const [selectedMember, setSelectedMember] = useState<ColonyMember | null>(null);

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="relative p-0 overflow-hidden border border-border bg-background shadow-2xl">
        <div
          className={cn(
            'pointer-events-none absolute inset-0 bg-gradient-to-b opacity-20',
            app.bannerGradient || 'from-accent-indigo via-primary to-accent-purple'
          )}
        />
        <ActivityDestinationAppHeader app={app} />

        <div className="relative p-4 sm:p-5 space-y-4">
          {!isVoiceOnly ? (
            <div>
              <label className="text-xss font-bold text-muted-foreground label-caps block mb-1.5">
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
                  <Server className="size-4" />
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
                  <MessageSquare className="size-4" />
                  <span>{t('Pesan Langsung')}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-primary/10 border border-primary/20 text-xs text-primary font-medium">
              <Volume2 className="size-4 shrink-0" />
              <span>
                {app.supportsStandalone
                  ? t('Pilih Voice Channel untuk membuka bersama panggilan, atau klik Buka Standalone tanpa channel.')
                  : t('AntApp ini hanya dapat dijalankan di Saluran Suara (Voice Channel).')}
              </span>
            </div>
          )}

          {targetType === 'server' && (
            <ActivityDestinationServerPicker
              availableServers={availableServers}
              selectedColonyId={selectedColonyId}
              setSelectedColonyId={setSelectedColonyId}
              selectedColony={selectedColony}
              voiceChannels={voiceChannels}
              textChannels={textChannels}
              serverChannels={serverChannels}
              selectedChannelId={selectedChannelId}
              setSelectedChannelId={setSelectedChannelId}
              isVoiceOnly={isVoiceOnly}
            />
          )}

          {targetType === 'dm' && (
            <ActivityDestinationDmPicker
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              filteredMembers={filteredMembers}
              selectedMember={selectedMember}
              selectedDMId={selectedDMId}
              setSelectedMember={setSelectedMember}
              setSelectedDMId={setSelectedDMId}
            />
          )}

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
                <Laptop className="size-3.5 text-primary" />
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
                <Play className="size-3.5 fill-current" />
                <span>{t('Luncurkan ke Saluran')}</span>
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
