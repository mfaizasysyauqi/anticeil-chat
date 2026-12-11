import { Volume2, Hash, Check } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import type { ColonyChannel, Colony } from '@/features/chat/domain/entities/chat-types';

export interface ActivityDestinationServerPickerProps {
  availableServers: Colony[];
  selectedColonyId: string;
  setSelectedColonyId: (id: string) => void;
  selectedColony?: Colony;
  voiceChannels: ColonyChannel[];
  textChannels: ColonyChannel[];
  serverChannels: ColonyChannel[];
  selectedChannelId: string;
  setSelectedChannelId: (id: string) => void;
  isVoiceOnly: boolean;
}

export function ActivityDestinationServerPicker({
  availableServers,
  selectedColonyId,
  setSelectedColonyId,
  selectedColony,
  voiceChannels,
  textChannels,
  serverChannels,
  selectedChannelId,
  setSelectedChannelId,
  isVoiceOnly,
}: ActivityDestinationServerPickerProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3.5">
      {availableServers.length === 0 ? (
        <div className="p-4 rounded-xl bg-muted/40 border border-dashed border-border text-center text-xs text-muted-foreground">
          {t('Belum ada server yang Anda ikuti. Buat atau gabung ke server terlebih dahulu.')}
        </div>
      ) : (
        <>
          <div className="space-y-1.5">
            <label className="text-2xs font-semibold text-muted-foreground flex items-center justify-between">
              <span>{t('1. Pilih Colony')}</span>
              <span className="text-xss font-mono text-muted-foreground/70">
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
                    <div className="size-6 rounded-md bg-secondary border border-border flex items-center justify-center text-2xs font-bold text-foreground shrink-0">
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

          <div className="space-y-1.5 pt-1 border-t border-border/50">
            <label className="text-2xs font-semibold text-muted-foreground flex items-center justify-between">
              <span>{t('2. Pilih Saluran di {{colony}}', { colony: selectedColony?.name || '' })}</span>
              <span className="text-xss text-primary font-semibold">
                {t('Disarankan: Saluran Suara')}
              </span>
            </label>

            <div className="space-y-1 max-h-36 overflow-y-auto custom-scrollbar">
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
  );
}
