import { useState } from 'react';
import { Volume2, MapPin, Calendar as CalendarIcon } from 'lucide-react';
import dayjs from 'dayjs';
import { Button } from '@/shared/ui/button';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import type { CalendarEvent } from '@/features/calendar/domain/entities/index';
import { EventWizardStepInfo, EventWizardStepLocation } from '@/features/events/presentation/components/event-wizard-steps';

export interface EventCreateWizardProps {
  open?: boolean;
  activeColony: Colony | null;
  channels: ColonyChannel[];
  voiceChannels: ColonyChannel[];
  onCancel: () => void;
  onFinish: (eventData: Partial<CalendarEvent>) => Promise<void>;
  currentUser?: any;
}

export function EventCreateWizard({
  open = true,
  activeColony,
  channels,
  voiceChannels,
  onCancel,
  onFinish,
  currentUser: _currentUser,
}: EventCreateWizardProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [locationType, setLocationType] = useState<'voice' | 'external'>('voice');
  const [selectedChannelId, setSelectedChannelId] = useState<string>(
    voiceChannels[0]?.id || ''
  );
  const [externalLocation, setExternalLocation] = useState<string>('');

  const [topic, setTopic] = useState('');
  const [startDate, setStartDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [startTime, setStartTime] = useState(
    dayjs().add(1, 'hour').minute(0).format('HH:mm')
  );
  const [_frequency, _setFrequency] = useState('none');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const channel = channels.find((c) => c.id === selectedChannelId);
      const startDateTime = `${startDate}T${startTime}:00`;

      await onFinish({
        title: topic.trim(),
        description: description.trim() || undefined,
        type: locationType === 'voice' ? 'meeting' : 'activity',
        startTime: startDateTime,
        colonyId: activeColony?.id,
        hubName: activeColony?.name || 'Komunitas',
        channelId: locationType === 'voice' ? selectedChannelId : undefined,
        channelName: locationType === 'voice' ? channel?.name || 'Voice Room' : externalLocation || 'Somewhere Else',
        status: 'scheduled',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <MediumDialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onCancel();
      }}
      title={
        step === 1
          ? t('Where is your event?')
          : step === 2
          ? t("What's your event about?")
          : t('Review Event')
      }
      description={
        step === 1
          ? 'So no one gets lost on where to go.'
          : step === 2
          ? 'Fill out the details of your event.'
          : "Here's a preview of your upcoming event."
      }
      icon={<CalendarIcon className="w-5 h-5 text-primary" />}
      headerContent={
        <div className="space-y-1.5 pt-1">
          <div className="grid grid-cols-3 gap-2">
            <div
              className={cn(
                'h-1 rounded-full transition-all',
                step >= 1 ? 'bg-primary' : 'bg-muted'
              )}
            />
            <div
              className={cn(
                'h-1 rounded-full transition-all',
                step >= 2 ? 'bg-primary' : 'bg-muted'
              )}
            />
            <div
              className={cn(
                'h-1 rounded-full transition-all',
                step >= 3 ? 'bg-primary' : 'bg-muted'
              )}
            />
          </div>
          <div className="flex justify-between text-2xs font-semibold text-muted-foreground">
            <span className={step === 1 ? 'text-primary font-bold' : ''}>{t('Location')}</span>
            <span className={step === 2 ? 'text-primary font-bold' : ''}>{t('Event Info')}</span>
            <span className={step === 3 ? 'text-primary font-bold' : ''}>{t('Review')}</span>
          </div>
        </div>
      }
      footer={
        <div className="flex items-center justify-between w-full">
          {step > 1 ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setStep((s) => (s - 1) as any)}
              className="h-9 px-4 text-xs font-semibold cursor-pointer"
            >
              {t('Back')}
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={onCancel}
              className="h-9 px-4 text-xs font-semibold cursor-pointer"
            >
              {t('Cancel')}
            </Button>
          )}

          <div className="flex items-center gap-2">
            {step < 3 ? (
              <Button
                size="sm"
                onClick={() => {
                  if (step === 1 && locationType === 'external' && !externalLocation.trim()) {
                    return;
                  }
                  if (step === 2 && !topic.trim()) {
                    return;
                  }
                  setStep((s) => (s + 1) as any);
                }}
                disabled={
                  (step === 1 && locationType === 'external' && !externalLocation.trim()) ||
                  (step === 2 && !topic.trim())
                }
                className="h-9 px-4 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs rounded-lg"
              >
                {t('Next')}
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="h-9 px-4 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs rounded-lg"
              >
                {isSubmitting ? t('Creating Event...') : t('Create Event')}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-4 py-1">
        {/* ── STEP 1: LOCATION ── */}
        {step === 1 && (
          <EventWizardStepLocation
            locationType={locationType}
            setLocationType={setLocationType}
            selectedChannelId={selectedChannelId}
            setSelectedChannelId={setSelectedChannelId}
            voiceChannels={voiceChannels}
            externalLocation={externalLocation}
            setExternalLocation={setExternalLocation}
          />
        )}

        {/* ── STEP 2: EVENT INFO ── */}
        {step === 2 && (
          <EventWizardStepInfo
            topic={topic}
            setTopic={setTopic}
            startDate={startDate}
            setStartDate={setStartDate}
            startTime={startTime}
            setStartTime={setStartTime}
            description={description}
            setDescription={setDescription}
          />
        )}

        {/* ── STEP 3: REVIEW ── */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-border bg-card/60 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-primary">
                <CalendarIcon className="w-4 h-4" />
                <span>{dayjs(startDate).format('dddd, D MMMM YYYY')} @ {startTime}</span>
              </div>
              <h3 className="text-base font-bold text-foreground leading-snug">{topic}</h3>
              {description && (
                <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
              )}
              <div className="pt-2 border-t border-border/40 flex items-center gap-2 text-xs text-muted-foreground">
                {locationType === 'voice' ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-primary" />
                    <span>{channels.find((c) => c.id === selectedChannelId)?.name || 'General Voice'}</span>
                  </>
                ) : (
                  <>
                    <MapPin className="w-3.5 h-3.5 text-primary" />
                    <span>{externalLocation || 'External Location'}</span>
                  </>
                )}
              </div>
            </div>

            <div className="text-center py-2 space-y-1">
              <h4 className="text-base font-bold text-foreground">{t("Here's a preview of your event.")}</h4>
              <p className="text-xs text-muted-foreground">
                {t("This event will auto start when it's time and alert the channel.")}
              </p>
            </div>
          </div>
        )}
      </div>
    </MediumDialog>
  );
}
