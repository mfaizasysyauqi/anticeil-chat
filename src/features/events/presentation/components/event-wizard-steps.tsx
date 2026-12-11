import React from 'react';
import { Volume2, MapPin } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { useTranslation } from '@/core/i18n/index';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';

export interface EventWizardStepLocationProps {
  locationType: 'voice' | 'external';
  setLocationType: React.Dispatch<React.SetStateAction<'voice' | 'external'>>;
  selectedChannelId: string;
  setSelectedChannelId: React.Dispatch<React.SetStateAction<string>>;
  voiceChannels: ColonyChannel[];
  externalLocation: string;
  setExternalLocation: React.Dispatch<React.SetStateAction<string>>;
}

export function EventWizardStepLocation({
  locationType,
  setLocationType,
  selectedChannelId,
  setSelectedChannelId,
  voiceChannels,
  externalLocation,
  setExternalLocation,
}: EventWizardStepLocationProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-bold text-foreground">{t('Where is your event?')}</h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          {t('So no one gets lost on where to go.')}
        </p>
      </div>

      {/* Radio 1: Voice Channel */}
      <label
        onClick={() => setLocationType('voice')}
        className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
          locationType === 'voice'
            ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
            : 'border-border bg-card hover:bg-muted/40'
        }`}
      >
        <div
          className={`size-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 transition-all ${
            locationType === 'voice'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-muted-foreground/40'
          }`}
        >
          {locationType === 'voice' && <div className="size-1.5 rounded-full bg-primary-foreground" />}
        </div>
        <div className="space-y-0.5 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
            <Volume2 className="w-4 h-4 text-muted-foreground" />
            <span>{t('Voice Channel')}</span>
          </div>
          <p className="text-2xs text-muted-foreground leading-relaxed">
            {t('Hang out with voice, video, screenshare, and Go Live.')}
          </p>
        </div>
      </label>

      {/* Radio 2: Somewhere Else */}
      <label
        onClick={() => setLocationType('external')}
        className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
          locationType === 'external'
            ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
            : 'border-border bg-card hover:bg-muted/40'
        }`}
      >
        <div
          className={`size-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 transition-all ${
            locationType === 'external'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-muted-foreground/40'
          }`}
        >
          {locationType === 'external' && <div className="size-1.5 rounded-full bg-primary-foreground" />}
        </div>
        <div className="space-y-0.5 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
            <MapPin className="w-4 h-4 text-muted-foreground" />
            <span>{t('Somewhere Else')}</span>
          </div>
          <p className="text-2xs text-muted-foreground leading-relaxed">
            {t('Text channel, external link, or in-person location.')}
          </p>
        </div>
      </label>

      {/* Sub-inputs based on selection */}
      {locationType === 'voice' ? (
        <div className="space-y-1.5 pt-1">
          <label className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Select a channel')} <span className="text-destructive-text">*</span>
          </label>
          <Select value={selectedChannelId} onValueChange={setSelectedChannelId}>
            <SelectTrigger className="w-full bg-card border-border text-xs h-10">
              <SelectValue placeholder={t('Pilih Voice Channel')} />
            </SelectTrigger>
            <SelectContent className="bg-card border-border text-xs">
              {voiceChannels.length === 0 ? (
                <SelectItem value="none" disabled>
                  {t('Tidak ada voice channel')}
                </SelectItem>
              ) : (
                voiceChannels.map((vc) => (
                  <SelectItem key={vc.id} value={vc.id}>
                    <div className="flex items-center gap-2">
                      <Volume2 className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>{vc.name}</span>
                    </div>
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <div className="space-y-1.5 pt-1">
          <label className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Enter a location')} <span className="text-destructive-text">*</span>
          </label>
          <Input
            value={externalLocation}
            onChange={(e) => setExternalLocation(e.target.value)}
            placeholder={t('Add a location, link, or something.')}
            className="bg-card border-border text-xs h-10"
          />
        </div>
      )}
    </div>
  );
}

export interface EventWizardStepInfoProps {
  topic: string;
  setTopic: React.Dispatch<React.SetStateAction<string>>;
  startDate: string;
  setStartDate: React.Dispatch<React.SetStateAction<string>>;
  startTime: string;
  setStartTime: React.Dispatch<React.SetStateAction<string>>;
  description: string;
  setDescription: React.Dispatch<React.SetStateAction<string>>;
}

export function EventWizardStepInfo({
  topic,
  setTopic,
  startDate,
  setStartDate,
  startTime,
  setStartTime,
  description,
  setDescription,
}: EventWizardStepInfoProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3.5">
      <div>
        <h3 className="text-lg font-bold text-foreground">{t("What's your event about?")}</h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          {t('Fill out the details of your event.')}
        </p>
      </div>

      <div className="space-y-1">
        <label className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('Event Topic')} <span className="text-destructive-text">*</span>
        </label>
        <Input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder={t('Judul acara komunitas...')}
          className="bg-card border-border text-xs h-9"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Start Date')} <span className="text-destructive-text">*</span>
          </label>
          <Input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="bg-card border-border text-xs h-9 [color-scheme:dark]"
          />
        </div>
        <div className="space-y-1">
          <label className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Start Time')} <span className="text-destructive-text">*</span>
          </label>
          <Input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="bg-card border-border text-xs h-9 [color-scheme:dark]"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('Description')}
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('Apa yang akan dilakukan dalam acara ini? Berikan rincian singkat...')}
          className="w-full bg-card border border-border rounded-md p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary min-h-[70px] resize-none"
        />
      </div>
    </div>
  );
}
