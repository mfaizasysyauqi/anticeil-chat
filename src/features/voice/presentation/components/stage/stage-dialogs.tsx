import { Podcast, Mic } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import { Checkbox } from '@/shared/ui/checkbox';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { SmallDialog } from '@/shared/ui/small-dialog';
import { useTranslation } from '@/core/i18n/index';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';

export interface StageDialogsProps {
  channel: ColonyChannel;
  isStartStageModalOpen: boolean;
  setIsStartStageModalOpen: (open: boolean) => void;
  isEndStageModalOpen: boolean;
  setIsEndStageModalOpen: (open: boolean) => void;
  isChangeTopicModalOpen: boolean;
  setIsChangeTopicModalOpen: (open: boolean) => void;
  newTopicInput: string;
  setNewTopicInput: (value: string) => void;
  notifyEveryone: boolean;
  setNotifyEveryone: (value: boolean) => void;
  onStartStage: () => void;
  onEndStage: () => void;
  onSaveTopic: () => void;
  onDisconnect?: () => void;
}

export function StageDialogs({
  channel,
  isStartStageModalOpen,
  setIsStartStageModalOpen,
  isEndStageModalOpen,
  setIsEndStageModalOpen,
  isChangeTopicModalOpen,
  setIsChangeTopicModalOpen,
  newTopicInput,
  setNewTopicInput,
  notifyEveryone,
  setNotifyEveryone,
  onStartStage,
  onEndStage,
  onSaveTopic,
  onDisconnect,
}: StageDialogsProps) {
  const { t } = useTranslation();
  return (
    <>
      <MediumDialog
        open={isStartStageModalOpen}
        onOpenChange={setIsStartStageModalOpen}
        title={t('What will you be talking about?')}
        description={t('Write a topic to start your Stage.')}
        icon={
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 shadow-xs">
            <Mic className="w-5 h-5" />
          </div>
        }
        confirmLabel={t('Start Stage')}
        cancelLabel={t('Batal')}
        onConfirm={onStartStage}
      >
        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground flex items-center gap-1">
              <span>{t('Stage Topic')}</span> <span className="text-destructive">*</span>
            </label>
            <Input
              value={newTopicInput}
              onChange={(e) => setNewTopicInput(e.target.value)}
              placeholder={channel.topic || channel.description || t('Topik #{{channel}}', { channel: channel.name })}
              className="bg-card border-border text-foreground text-xs h-9 rounded-lg focus-visible:ring-primary"
              autoFocus
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Checkbox
              id="notify-everyone"
              checked={notifyEveryone}
              onCheckedChange={(c) => setNotifyEveryone(!!c)}
            />
            <label
              htmlFor="notify-everyone"
              className="text-xs text-foreground cursor-pointer font-medium select-none"
            >
              {t('Notify @everyone')}
            </label>
          </div>
        </div>
      </MediumDialog>

      <SmallDialog
        open={isEndStageModalOpen}
        onOpenChange={setIsEndStageModalOpen}
        title={t('Do you want to also end the Stage?')}
        titleClassName="text-base font-bold text-foreground"
        description={t('A Stage with no speakers will automatically end after a few minutes.')}
        confirmLabel={t('Disconnect and End')}
        cancelLabel={t('No, just disconnect quietly')}
        variant="destructive"
        onConfirm={onEndStage}
        onClose={() => {
          setIsEndStageModalOpen(false);
          onDisconnect?.();
        }}
      />

      <MediumDialog
        open={isChangeTopicModalOpen}
        onOpenChange={setIsChangeTopicModalOpen}
        title={t('Change the topic')}
        description={t('Update the live discussion topic for all audience members.')}
        icon={
          <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 shadow-xs">
            <Podcast className="w-4 h-4" />
          </div>
        }
        confirmLabel={t('Simpan Topik')}
        cancelLabel={t('Batal')}
        onConfirm={onSaveTopic}
      >
        <div className="space-y-1.5 py-1">
          <label className="text-xs font-semibold text-foreground block">
            {t('Topik Baru')}
          </label>
          <Input
            value={newTopicInput}
            onChange={(e) => setNewTopicInput(e.target.value)}
            placeholder={channel.topic || channel.description || t('Topik #{{channel}}', { channel: channel.name })}
            className="bg-card border-border text-foreground text-xs h-9 rounded-lg focus-visible:ring-primary"
            autoFocus
          />
        </div>
      </MediumDialog>
    </>
  );
}
