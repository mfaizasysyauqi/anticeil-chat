import React, { useState } from 'react';
import dayjs from 'dayjs';
import { Calendar as CalendarIcon, Volume2 } from 'lucide-react';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { FormField, FormInput } from '@/shared/ui/form-dialog';
import { FormDropdown } from '@/shared/ui/form-dropdown';
import { SettingsTextarea } from '@/shared/ui/settings-form';
import { useTranslation } from '@/core/i18n/index';
import type { Colony, ColonyChannel } from '@/core/types';
import type { CalendarEvent } from '@/shared/contracts/calendar/index';

export interface CalendarScheduleDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  colonies: Colony[];
  channels: ColonyChannel[];
  onCreateEvent?: (event: Omit<CalendarEvent, 'id'>) => void;
  defaultDate?: string;
}

export function CalendarScheduleDialog({
  isOpen,
  onOpenChange,
  colonies,
  channels,
  onCreateEvent,
  defaultDate,
}: CalendarScheduleDialogProps) {
  const { t } = useTranslation();
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newType, setNewType] = useState<CalendarEvent['type']>('meeting');
  const [newDate, setNewDate] = useState(defaultDate || dayjs().format('YYYY-MM-DD'));
  const [newTime, setNewTime] = useState('14:00');
  const [selectedColonyId, setSelectedColonyId] = useState(colonies[0]?.id || 'anticeil');
  const [selectedChannelId, setSelectedChannelId] = useState('');

  const voiceChannels = channels.filter(
    (c) => (c.colonyId || 'anticeil') === selectedColonyId && c.type === 'voice'
  );

  const handleTypeChange = (value: string) => {
    if (value === 'meeting' || value === 'task' || value === 'activity') {
      setNewType(value);
    }
  };

  const handleColonyChange = (value: string) => {
    setSelectedColonyId(value);
    setSelectedChannelId('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const startDateTime = `${newDate}T${newTime}:00`;

    const selectedColony = colonies.find((h) => h.id === selectedColonyId);
    const selectedChannel = channels.find((c) => c.id === selectedChannelId);

    onCreateEvent?.({
      title: newTitle.trim(),
      description: newDescription.trim() || undefined,
      startTime: startDateTime,
      type: newType,
      colonyId: selectedColonyId,
      hubName: selectedColony?.name || t('Komunitas Anticeil'),
      channelId: selectedChannelId || undefined,
      channelName: selectedChannel?.name || t('General Voice'),
      status: 'scheduled',
    });

    onOpenChange(false);
    setNewTitle('');
    setNewDescription('');
  };

  return (
    <MediumDialog
      open={isOpen}
      onOpenChange={onOpenChange}
      icon={<CalendarIcon className="size-4 text-primary" />}
      title={t('Jadwalkan Acara / Meeting')}
      description={t('Rencanakan panggilan suara atau pertemuan komunitas dengan rekan tim')}
      onSubmit={handleSubmit}
      cancelLabel={t('Batal')}
      confirmLabel={t('Simpan Jadwal')}
    >
      <FormField label={t('Judul Acara / Meeting *')} htmlFor="calendar-schedule-title">
        <FormInput
          id="calendar-schedule-title"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder={t('Contoh: Sprint Planning Minggu 4')}
          required
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <FormDropdown
          label={t('Jenis Jadwal')}
          value={newType}
          onChange={handleTypeChange}
          size="sm"
          options={[
            { value: 'meeting', label: t('Meeting') },
            { value: 'task', label: t('Tugas') },
            { value: 'activity', label: t('Aktivitas') },
          ]}
        />
        <FormField label={t('Tanggal')} htmlFor="calendar-schedule-date">
          <FormInput
            id="calendar-schedule-date"
            type="date"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            required
          />
        </FormField>
        <FormField label={t('Waktu (WIB)')} htmlFor="calendar-schedule-time">
          <FormInput
            id="calendar-schedule-time"
            type="time"
            value={newTime}
            onChange={(e) => setNewTime(e.target.value)}
            required
          />
        </FormField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormDropdown
          label={t('Pilih Colony / Komunitas')}
          value={selectedColonyId}
          onChange={handleColonyChange}
          placeholder={t('Pilih Colony...')}
          size="sm"
          options={colonies.map((colony) => ({ value: colony.id, label: colony.name }))}
        />
        <FormDropdown
          label={t('Saluran Suara (Voice)')}
          value={selectedChannelId}
          onChange={setSelectedChannelId}
          placeholder={t('Pilih Saluran...')}
          size="sm"
          options={
            voiceChannels.length === 0
              ? [{ value: '_empty', label: t('Tidak ada saluran suara'), disabled: true }]
              : voiceChannels.map((channel) => ({
                  value: channel.id,
                  label: channel.name,
                  icon: <Volume2 className="size-3.5" />,
                }))
          }
        />
      </div>

      <FormField label={t('Deskripsi / Agenda Pembahasan')} htmlFor="calendar-schedule-description">
        <SettingsTextarea
          id="calendar-schedule-description"
          value={newDescription}
          onChange={(e) => setNewDescription(e.target.value)}
          placeholder={t('Tuliskan topik agenda meeting yang akan dibahas...')}
          rows={4}
        />
      </FormField>
    </MediumDialog>
  );
}
